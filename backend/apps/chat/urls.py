from django.urls import path

from .views import ChatRoomListCreateView, MessageListCreateView, SessionKeyView

urlpatterns = [
    path("rooms/", ChatRoomListCreateView.as_view(), name="chat_rooms"),
    path("rooms/<int:room_id>/messages/", MessageListCreateView.as_view(), name="messages"),
    path("rooms/<int:room_id>/session-key/", SessionKeyView.as_view(), name="session_key"),
]
