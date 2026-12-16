from django.db.models import QuerySet

from .models import ReturnRequest


def customer_returns(user) -> QuerySet[ReturnRequest]:
    return ReturnRequest.objects.select_related("order", "user").filter(user=user)


def admin_returns() -> QuerySet[ReturnRequest]:
    return ReturnRequest.objects.select_related("order", "user").all()


def filter_returns(qs: QuerySet[ReturnRequest], params) -> QuerySet[ReturnRequest]:
    status = (params.get("status") or "").strip()
    q = (params.get("q") or "").strip()
    if status:
        qs = qs.filter(status=status)
    if q:
        qs = qs.filter(order__number__icontains=q) | qs.filter(user__email__icontains=q) | qs.filter(reason__icontains=q)
    return qs.distinct()
