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
    password = serializers.CharField(write_only=True)

    class Meta:
        model = User
        fields = ["phone", "name", "email", "date_of_birth", "password", "role"]

    def create(self, validated_data):
        password = validated_data.pop("password")
        user = User.objects.create_user(password=password, **validated_data)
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
