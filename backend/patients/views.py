from rest_framework_simplejwt.tokens import RefreshToken
from django.db import transaction
from rest_framework.response import Response
from rest_framework import status, generics
from .models import User
from .serializers import UserSerializer, LoginSerializer, RegisterSerializer
from rest_framework.permissions import AllowAny, IsAuthenticated
from core.permissions import IsDoctor


class RegisterView(generics.CreateAPIView):
    queryset = User.objects.all()
    serializer_class = RegisterSerializer
    permission_classes = [AllowAny]  # ✅ No auth required

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        return Response(
            {"user": UserSerializer(user).data},
            status=status.HTTP_201_CREATED,
        )


class LoginView(generics.GenericAPIView):
    serializer_class = LoginSerializer
    permission_classes = [AllowAny]  # ✅ No auth required

    def post(self, request):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.validated_data["user"]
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
    