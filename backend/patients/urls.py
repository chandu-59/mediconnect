from django.urls import path
from .views import *

urlpatterns = [
    path('register/', RegisterView.as_view(), name='patient-register'),
    path('login/', LoginView.as_view(), name='patient-login'),\
    path('patients/', PatientListView.as_view(), name='patient-list'),
]
