from asgiref.sync import async_to_sync
from channels.testing import WebsocketCommunicator
from django.contrib.auth import get_user_model
from django.test import TransactionTestCase
from rest_framework import status
from rest_framework.test import APITestCase

from config.asgi import application

from .models import ChatRoom, Message, SessionKey

User = get_user_model()


class ChatTests(APITestCase):
	def setUp(self):
		self.user = User.objects.create_user(
			username="alice",
			email="alice@example.com",
			password="Password123!",
		)
		self.other_user = User.objects.create_user(
			username="bob",
			email="bob@example.com",
			password="Password123!",
		)
		self.client.force_authenticate(user=self.user)

	def test_create_room_adds_participants(self):
		response = self.client.post(
			"/api/chat/rooms/",
			{"name": "Test Room", "participants": [self.other_user.id]},
			format="json",
		)

		self.assertEqual(response.status_code, status.HTTP_201_CREATED)
		room = ChatRoom.objects.get(id=response.data["id"])
		self.assertIn(self.user, room.participants.all())
		self.assertIn(self.other_user, room.participants.all())

	def test_list_messages(self):
		room = ChatRoom.objects.create(name="Room", is_direct=True)
		room.participants.set([self.user, self.other_user])
		Message.objects.create(
			chat_room=room,
			sender=self.user,
			encrypted_content="encrypted",
		)

		response = self.client.get(f"/api/chat/rooms/{room.id}/messages/")

		self.assertEqual(response.status_code, status.HTTP_200_OK)
		self.assertEqual(len(response.data), 1)

	def test_session_key_round_trip(self):
		room = ChatRoom.objects.create(name="Room", is_direct=True)
		room.participants.set([self.user, self.other_user])

		create_response = self.client.post(
			f"/api/chat/rooms/{room.id}/session-key/",
			{"encrypted_session_key": "encrypted-key"},
			format="json",
		)

		self.assertEqual(create_response.status_code, status.HTTP_201_CREATED)
		self.assertTrue(SessionKey.objects.filter(user=self.user, chat_room=room).exists())

		get_response = self.client.get(f"/api/chat/rooms/{room.id}/session-key/")

		self.assertEqual(get_response.status_code, status.HTTP_200_OK)
		self.assertEqual(get_response.data["encrypted_session_key"], "encrypted-key")


class ChatSocketTests(TransactionTestCase):
	def test_websocket_persists_message(self):
		user = User.objects.create_user(
			username="websock",
			email="websock@example.com",
			password="Password123!",
		)
		room = ChatRoom.objects.create(name="Socket Room", is_direct=True)
		room.participants.set([user])

		async def run_test():
			communicator = WebsocketCommunicator(application, f"/ws/chat/{room.id}/")
			communicator.scope["user"] = user
			connected, _ = await communicator.connect()
			self.assertTrue(connected)

			await communicator.send_json_to({"encrypted_content": "encrypted"})
			response = await communicator.receive_json_from()
			await communicator.disconnect()
			return response

		response = async_to_sync(run_test)()

		self.assertEqual(response["encrypted_content"], "encrypted")
		self.assertEqual(Message.objects.filter(chat_room=room, sender=user).count(), 1)
