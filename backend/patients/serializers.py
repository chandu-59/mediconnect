from rest_framework import serializers
from django.contrib.auth import authenticate
from .models import User


class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = [
            "id",
            "phone",
            "name",
            "email",
            "date_of_birth",
            "role",      # ✅ patient / doctor / admin
        ]


class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=8)
    first_name = serializers.CharField(write_only=True, required=False, allow_blank=True)
    last_name = serializers.CharField(write_only=True, required=False, allow_blank=True)
    role = serializers.ChoiceField(choices=["patient", "doctor"], write_only=True)

    class Meta:
        model = User
        fields = [
            "phone",
            "name",
            "email",
            "date_of_birth",
            "password",
            "role",
            "first_name",
            "last_name",
        ]

    def validate_phone(self, value):
        if User.objects.filter(phone=value).exists():
            raise serializers.ValidationError("A user with this phone already exists.")
        return value

    def create(self, validated_data):
        password = validated_data.pop("password")
        role = validated_data.pop("role")
        first_name = validated_data.pop("first_name", "")
        last_name = validated_data.pop("last_name", "")
        validated_data.pop("name", None)

        from django.db import transaction
        from core.models import Doctor

        with transaction.atomic():
            name = " ".join(part for part in (first_name, last_name) if part).strip()
            doctor = None
            if role == "doctor":
                doctor = Doctor.objects.create(
                    first_name=first_name or name,
                    last_name=last_name,
                    phone=validated_data["phone"],
                    email=validated_data.get("email", ""),
                )

            user = User.objects.create_user(
                password=password,
                role=role,
                name=name,
                doctor=doctor,
                **validated_data,
            )
        return user


class LoginSerializer(serializers.Serializer):
    phone = serializers.CharField()
    password = serializers.CharField(write_only=True)

    def validate(self, data):
        phone = data.get("phone")
        password = data.get("password")

        if phone and password:
            user = authenticate(request=self.context.get("request"), phone=phone, password=password)
            if not user:
                raise serializers.ValidationError("Invalid phone or password")
        else:
            raise serializers.ValidationError("Must include 'phone' and 'password'")

        data["user"] = user
        return data
