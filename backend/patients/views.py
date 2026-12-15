import logging

from rest_framework_simplejwt.tokens import RefreshToken
from django.db import IntegrityError, transaction
from rest_framework.response import Response
from rest_framework import status, generics
from .models import User
from .serializers import UserSerializer, LoginSerializer, RegisterSerializer
from rest_framework.permissions import AllowAny, IsAuthenticated
from core.permissions import IsDoctor

logger = logging.getLogger(__name__)


class RegisterView(generics.CreateAPIView):
    queryset = User.objects.all()
    serializer_class = RegisterSerializer
    permission_classes = [AllowAny]  # ✅ No auth required

    def create(self, request, *args, **kwargs):
        role = request.data.get("role")
        logger.info("Registration attempt role=%s", role)

        serializer = self.get_serializer(data=request.data)
        if not serializer.is_valid():
            logger.warning("Registration validation failed role=%s errors=%s", role, serializer.errors)
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        try:
            user = serializer.save()
        except IntegrityError:
            logger.warning("Registration conflict role=%s (duplicate phone or constraint)", role, exc_info=True)
            return Response(
                {"phone": ["A user with this phone already exists."]},
                status=status.HTTP_400_BAD_REQUEST,
            )

        logger.info("Registration succeeded user_id=%s role=%s", user.id, user.role)
        return Response(
            {"user": UserSerializer(user).data},
            status=status.HTTP_201_CREATED,
        )



class LoginView(generics.GenericAPIView):
    serializer_class = LoginSerializer
    permission_classes = [AllowAny]  # ✅ No auth required

    def post(self, request):
        serializer = self.get_serializer(data=request.data)
        if not serializer.is_valid():
            logger.warning("Login rejected reason=%s", serializer.errors)
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
        user = serializer.validated_data["user"]
        logger.info("Login succeeded user_id=%s role=%s", user.id, user.role)
        refresh = RefreshToken.for_user(user)
        return Response(
            {
                "refresh": str(refresh),
                "access": str(refresh.access_token),
                "user": {
                    "id": user.id,
                    "phone": user.phone,
                    "name": user.name,
                    "role": user.role,  # 🔑 here you get 'patient', 'doctor', or 'admin'
                    "doctor_id": user.doctor_id if user.doctor else None
                },
            }
        )
    
class PatientListView(generics.ListCreateAPIView):
    queryset = User.objects.filter(role='patient')
    serializer_class = UserSerializer
    permission_classes = [IsAuthenticated, IsDoctor]

    def list(self, request, *args, **kwargs):
        response = super().list(request, *args, **kwargs)
        logger.info("Patient list viewed user_id=%s count=%s", request.user.id, len(response.data))
        return response

    def create(self, request, *args, **kwargs):
        response = super().create(request, *args, **kwargs)
        logger.info("Patient created id=%s by user_id=%s", response.data.get("id"), request.user.id)
        return response
    