from django.apps import AppConfig


class SellersConfig(AppConfig):
    default_auto_field = "django.db.models.BigAutoField"
    name = "apps.sellers"
    verbose_name = "Sellers"

    def ready(self) -> None:
        from . import signals  # noqa: F401
