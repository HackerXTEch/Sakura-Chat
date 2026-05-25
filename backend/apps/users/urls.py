from django.urls import path
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView

from .views import MeView, PublicKeyView, RegisterView, UpdatePublicKeyView, UserSearchView

urlpatterns = [
    path("register/", RegisterView.as_view(), name="register"),
    path("login/", TokenObtainPairView.as_view(), name="login"),
    path("refresh/", TokenRefreshView.as_view(), name="token_refresh"),
    path("me/", MeView.as_view(), name="me"),
    path("me/public-key/", UpdatePublicKeyView.as_view(), name="update_public_key"),
    path("users/search/", UserSearchView.as_view(), name="user_search"),
    path("users/<int:user_id>/public-key/", PublicKeyView.as_view(), name="public_key"),
]
