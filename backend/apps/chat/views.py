from django.shortcuts import get_object_or_404
from rest_framework import permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import ChatRoom, Message, SessionKey
from .serializers import ChatRoomSerializer, MessageSerializer, SessionKeySerializer


class ChatRoomListCreateView(APIView):
	permission_classes = [permissions.IsAuthenticated]

	def get(self, request):
		rooms = ChatRoom.objects.filter(participants=request.user).order_by("-created_at")
		serializer = ChatRoomSerializer(rooms, many=True)
		return Response(serializer.data)

	def post(self, request):
		serializer = ChatRoomSerializer(data=request.data)
		serializer.is_valid(raise_exception=True)
		room = serializer.save()
		room.participants.add(request.user)
		return Response(ChatRoomSerializer(room).data, status=status.HTTP_201_CREATED)


class MessageListCreateView(APIView):
	permission_classes = [permissions.IsAuthenticated]

	def get(self, request, room_id):
		room = get_object_or_404(ChatRoom, id=room_id, participants=request.user)
		messages = room.messages.select_related("sender").all()
		serializer = MessageSerializer(messages, many=True)
		return Response(serializer.data)

	def post(self, request, room_id):
		room = get_object_or_404(ChatRoom, id=room_id, participants=request.user)
		serializer = MessageSerializer(data=request.data)
		serializer.is_valid(raise_exception=True)
		message = Message.objects.create(
			chat_room=room,
			sender=request.user,
			encrypted_content=serializer.validated_data["encrypted_content"],
		)
		return Response(MessageSerializer(message).data, status=status.HTTP_201_CREATED)


class SessionKeyView(APIView):
	permission_classes = [permissions.IsAuthenticated]

	def get(self, request, room_id):
		room = get_object_or_404(ChatRoom, id=room_id, participants=request.user)
		session_key = get_object_or_404(SessionKey, chat_room=room, user=request.user)
		return Response(SessionKeySerializer(session_key).data)

	def post(self, request, room_id):
		room = get_object_or_404(ChatRoom, id=room_id, participants=request.user)
		serializer = SessionKeySerializer(data=request.data)
		serializer.is_valid(raise_exception=True)
		session_key, _created = SessionKey.objects.update_or_create(
			chat_room=room,
			user=request.user,
			defaults={"encrypted_session_key": serializer.validated_data["encrypted_session_key"]},
		)
		return Response(SessionKeySerializer(session_key).data, status=status.HTTP_201_CREATED)
