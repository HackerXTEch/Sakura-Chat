from django.contrib.auth import get_user_model
from rest_framework import status
from rest_framework.test import APITestCase

User = get_user_model()


class AuthTests(APITestCase):
	def test_register_returns_tokens(self):
		payload = {
			"username": "alice",
			"email": "alice@example.com",
			"password": "Password123!",
			"public_key": "test-public-key",
		}

		response = self.client.post("/api/auth/register/", payload, format="json")

		self.assertEqual(response.status_code, status.HTTP_201_CREATED)
		self.assertIn("access", response.data)
		self.assertIn("refresh", response.data)
		self.assertEqual(response.data["user"]["email"], payload["email"])

	def test_login_returns_tokens(self):
		User.objects.create_user(
			username="bob",
			email="bob@example.com",
			password="Password123!",
		)

		response = self.client.post(
			"/api/auth/login/",
			{"username": "bob", "password": "Password123!"},
			format="json",
		)

		self.assertEqual(response.status_code, status.HTTP_200_OK)
		self.assertIn("access", response.data)
		self.assertIn("refresh", response.data)

	def test_me_requires_auth(self):
		response = self.client.get("/api/auth/me/")

		self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

	def test_public_key_exchange(self):
		alice = User.objects.create_user(
			username="alice",
			email="alice@example.com",
			password="Password123!",
		)
		bob = User.objects.create_user(
			username="bob",
			email="bob@example.com",
			password="Password123!",
			public_key="bob-key",
		)
		self.client.force_authenticate(user=alice)

		update_response = self.client.post(
			"/api/auth/me/public-key/",
			{"public_key": "alice-key"},
			format="json",
		)

		self.assertEqual(update_response.status_code, status.HTTP_200_OK)
		self.assertEqual(update_response.data["public_key"], "alice-key")

		get_response = self.client.get(f"/api/auth/users/{bob.id}/public-key/")

		self.assertEqual(get_response.status_code, status.HTTP_200_OK)
		self.assertEqual(get_response.data["public_key"], "bob-key")
