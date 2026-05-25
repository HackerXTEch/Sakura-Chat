from rest_framework import permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken

from django.shortcuts import get_object_or_404
from django.contrib.auth import get_user_model

User = get_user_model()

from .serializers import PublicKeySerializer, RegisterSerializer, UserSerializer


class RegisterView(APIView):
	permission_classes = [permissions.AllowAny]

	def post(self, request):
		serializer = RegisterSerializer(data=request.data)
		serializer.is_valid(raise_exception=True)
		user = serializer.save()

		refresh = RefreshToken.for_user(user)
		return Response(
			{
				"user": UserSerializer(user).data,
				"refresh": str(refresh),
				"access": str(refresh.access_token),
			},
			status=status.HTTP_201_CREATED,
		)


class MeView(APIView):
	permission_classes = [permissions.IsAuthenticated]

	def get(self, request):
		return Response(UserSerializer(request.user).data)


class PublicKeyView(APIView):
	permission_classes = [permissions.IsAuthenticated]

	def get(self, request, user_id):
		user = get_object_or_404(type(request.user), id=user_id)
		return Response(PublicKeySerializer(user).data)


class UpdatePublicKeyView(APIView):
	permission_classes = [permissions.IsAuthenticated]

	def post(self, request):
		serializer = PublicKeySerializer(request.user, data=request.data, partial=True)
		serializer.is_valid(raise_exception=True)
		serializer.save()
		return Response(serializer.data, status=status.HTTP_200_OK)


class UserSearchView(APIView):
	permission_classes = [permissions.IsAuthenticated]

	def get(self, request):
		query = request.query_params.get("q", "")
		if not query:
			return Response([])
		
		# Exclude the current user from search results
		users = User.objects.filter(username__icontains=query).exclude(id=request.user.id)[:10]
		return Response(UserSerializer(users, many=True).data)
