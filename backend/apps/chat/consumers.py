import json

from channels.db import database_sync_to_async
from channels.generic.websocket import AsyncWebsocketConsumer

from .models import ChatRoom, Message


class ChatConsumer(AsyncWebsocketConsumer):
    async def connect(self):
        self.room_id = self.scope["url_route"]["kwargs"]["room_id"]
        self.group_name = f"chat_{self.room_id}"

        if not self.scope["user"].is_authenticated:
            await self.close()
            return

        room = await self._get_room()
        if not room:
            await self.close()
            return

        await self.channel_layer.group_add(self.group_name, self.channel_name)
        await self.accept()

    async def disconnect(self, close_code):
        await self.channel_layer.group_discard(self.group_name, self.channel_name)

    async def receive(self, text_data=None, bytes_data=None):
        if not text_data:
            return

        payload = json.loads(text_data)
        encrypted_content = payload.get("encrypted_content")
        if not encrypted_content:
            return

        room = await self._get_room()
        if not room:
            await self.close()
            return

        message = await self._create_message(room, encrypted_content)
        await self.channel_layer.group_send(
            self.group_name,
            {
                "type": "chat.message",
                "payload": {
                    "id": message.id,
                    "room_id": room.id,
                    "sender_id": message.sender_id,
                    "encrypted_content": message.encrypted_content,
                    "timestamp": message.timestamp.isoformat(),
                },
            },
        )

    async def chat_message(self, event):
        await self.send(text_data=json.dumps(event["payload"]))

    @database_sync_to_async
    def _get_room(self):
        return ChatRoom.objects.filter(
            id=self.room_id,
            participants=self.scope["user"],
        ).first()

    @database_sync_to_async
    def _create_message(self, room, encrypted_content):
        return Message.objects.create(
            chat_room=room,
            sender=self.scope["user"],
            encrypted_content=encrypted_content,
        )
