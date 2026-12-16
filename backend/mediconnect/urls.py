from django.contrib import admin
from django.urls import include, path, re_path
from django.views.generic import TemplateView
from rest_framework_simplejwt.views import TokenRefreshView
from core.health import health_check
from core.urls import api_root_view

urlpatterns = [
    path('health/', health_check, name='health'),
    path('admin/', admin.site.urls),
    path('api/token/refresh/', TokenRefreshView.as_view(), name='token-refresh'),
    path('api/', api_root_view, name='api-root'),
    path('', include('core.urls')),
    path('patients/', include('patients.urls')),
    path('', TemplateView.as_view(template_name='index.html'), name='frontend'),
    re_path(
        r'^(?:signup|doctor-login|doctor-signup|home|dashboard|doctors|my-medi-kit|patients(?:/new|/case-sheets/new|/timeline|/case-sheets/prescriptions|/[^/]+/complaint)?|doctor/availability|unauthorized)/?$',
        TemplateView.as_view(template_name='index.html'),
        name='frontend-route',
    ),
]
