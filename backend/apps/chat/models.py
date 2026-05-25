from django.conf import settings
from django.db import models


class ChatRoom(models.Model):
	name = models.CharField(max_length=255)
	participants = models.ManyToManyField(settings.AUTH_USER_MODEL, related_name='chat_rooms')
	is_direct = models.BooleanField(default=False)
	created_at = models.DateTimeField(auto_now_add=True)

	def __str__(self):
		return self.name


class Message(models.Model):
	sender = models.ForeignKey(
		settings.AUTH_USER_MODEL,
		on_delete=models.CASCADE,
		related_name='messages_sent',
	)
	chat_room = models.ForeignKey(ChatRoom, on_delete=models.CASCADE, related_name='messages')
	encrypted_content = models.TextField()
	timestamp = models.DateTimeField(auto_now_add=True)
	is_edited = models.BooleanField(default=False)
	edited_at = models.DateTimeField(null=True, blank=True)

	class Meta:
		ordering = ['timestamp']


class SessionKey(models.Model):
	user = models.ForeignKey(
		settings.AUTH_USER_MODEL,
		on_delete=models.CASCADE,
		related_name='session_keys',
	)
	chat_room = models.ForeignKey(
		ChatRoom,
		on_delete=models.CASCADE,
		related_name='session_keys',
	)
	encrypted_session_key = models.TextField()
	created_at = models.DateTimeField(auto_now_add=True)
	updated_at = models.DateTimeField(auto_now=True)

	class Meta:
		unique_together = ('user', 'chat_room')
