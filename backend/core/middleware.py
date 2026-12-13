from django.conf import settings


class HealthCheckHostMiddleware:
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        if request.path_info == "/health/":
            allowed_host = next(
                (host.lstrip(".") for host in settings.ALLOWED_HOSTS if host != "*"),
                "localhost",
            )
            request.META["HTTP_HOST"] = allowed_host

        return self.get_response(request)
