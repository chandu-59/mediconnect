from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework.response import Response
from rest_framework import status, generics
from .models import User
from .serializers import UserSerializer, LoginSerializer
from rest_framework.permissions import AllowAny


class RegisterView(generics.CreateAPIView):
    queryset = User.objects.all()
    serializer_class = UserSerializer
    permission_classes = [AllowAny]  # ✅ No auth required

    def create(self, request, *args, **kwargs):
        phone = request.data.pop("phone")
        password = request.data.pop("password")

        if not phone or not password:
            return Response(
                {"error": "Phone and password are required."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if User.objects.filter(phone=phone).exists():
            return Response(
                {"error": "User with this phone already exists."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        user = User.objects.create_user(phone=phone, password=password, **request.data)
        if request.data.get("role") == "doctor":
            user.role = "doctor"
            user.save()
            # create a doctor model with the details from request.data and link the user to it
            from core.models import Doctor
            print(request.data)
            Doctor.objects.create(user=user, **request.data)
            
        return Response(UserSerializer(user).data, status=status.HTTP_201_CREATED)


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
                },
            }
        )
    
class PatientListView(generics.ListCreateAPIView):
    queryset = User.objects.filter(role='patient')
    serializer_class = UserSerializer
    