from django.contrib.auth import get_user_model
from rest_framework import serializers

from .models import ChatRoom, Message, SessionKey

User = get_user_model()


class ChatRoomSerializer(serializers.ModelSerializer):
    participants = serializers.PrimaryKeyRelatedField(
        queryset=User.objects.all(), many=True, write_only=True
    )
    participants_detail = serializers.SerializerMethodField(read_only=True)

    class Meta:
        model = ChatRoom
        fields = (
            "id",
            "name",
            "participants",
            "participants_detail",
            "is_direct",
            "created_at",
        )

    def get_participants_detail(self, obj):
        return [
            {"id": user.id, "username": user.username, "email": user.email}
            for user in obj.participants.all()
        ]


class MessageSerializer(serializers.ModelSerializer):
    sender = serializers.SerializerMethodField(read_only=True)

    class Meta:
        model = Message
        fields = (
            "id",
            "sender",
            "chat_room",
            "encrypted_content",
            "timestamp",
            "is_edited",
            "edited_at",
        )
        read_only_fields = ("chat_room",)

    def get_sender(self, obj):
        return {"id": obj.sender_id, "username": obj.sender.username}


class SessionKeySerializer(serializers.ModelSerializer):
    class Meta:
        model = SessionKey
        fields = (
            "id",
            "chat_room",
            "encrypted_session_key",
            "created_at",
            "updated_at",
        )
        read_only_fields = ("chat_room", "created_at", "updated_at")
