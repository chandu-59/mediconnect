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

        if request.data.get("role") == "doctor":
            
            # create a doctor model with the details from request.data and link the user to it
            from core.models import Doctor
            print("Creating doctor profile...", request.data)
            doctor = Doctor.objects.create(
                first_name=request.data.get("first_name"),
                last_name=request.data.get("last_name"),
                phone=request.data.get("phone"),
                email=request.data.get("email"),
                speciality= "Homoeopath" , #request.data.get("specialization"),
            )

        phone = request.data.pop("phone")
        password = request.data.pop("password")
        name = request.data.pop("first_name", "") + " " + request.data.pop("last_name", "")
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

        user = User.objects.create_user(name = name, phone=phone, password=password, doctor_id =  doctor.id if request.data.get("role") == "doctor" else None
                                         ,**request.data)
            
        return Response(UserSerializer(user).data, status=status.HTTP_201_CREATED)


class LoginView(generics.GenericAPIView):
    serializer_class = LoginSerializer
    permission_classes = [AllowAny]  # ✅ No auth required

    def post(self, request):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.validated_data["user"]
        print("Logged in user:", user)

        refresh = RefreshToken.for_user(user)
        print("user doctor id:", user.doctor_id)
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
    