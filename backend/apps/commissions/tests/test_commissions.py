import pytest
from decimal import Decimal
from django.urls import reverse

from apps.orders.models import Order, OrderItem
from apps.sellers.models import SellerProfile

from apps.commissions.models import CommissionRecord, Settlement
from apps.commissions import services


def make_order(customer, seller, number, total='100.00'):
    order = Order.objects.create(user=customer, number=number, status=Order.Status.CONFIRMED, payment_status=Order.PaymentStatus.PAID, currency='INR', subtotal=total, total=total, shipping_name='A', shipping_phone='1', shipping_address1='x', shipping_city='c', shipping_state='s', shipping_postal_code='1', shipping_country='IN')
    item = OrderItem.objects.create(order=order, seller=seller, product_name='Item', product_slug='item', currency='INR', base_unit_price=total, unit_price=total, quantity=1, line_subtotal=total, line_total=total)
    return order, item


@pytest.mark.django_db
def test_commission_created_settled_and_api(customer, seller, admin, api):
    SellerProfile.objects.get_or_create(user=seller, defaults={'store_name': 'Seller', 'commission_rate': Decimal('10.00')})
    order, item = make_order(customer, seller, 'SS-C-1')
    recs = services.ensure_commissions_for_paid_order(order)
    assert len(recs) == 1
    rec = recs[0]
    assert rec.gross_amount == Decimal('100.00')
    assert rec.commission_amount == Decimal('10.00')
    assert rec.seller_earning == Decimal('90.00')

    api.force_authenticate(user=seller)
    res = api.get(reverse('commissions:seller-commission-list'))
    assert res.status_code == 200
    assert len(res.data) == 1
    assert res.data[0]['order_number'] == 'SS-C-1'
    assert res.data[0]['product_name'] == 'Item'
    assert res.data[0]['commission_amount'] == '10.00'
    assert res.data[0]['seller_earning'] == '90.00'
    assert res.data[0]['settlement_reference'] == ''
    res = api.get(reverse('commissions:seller-commission-summary'))
    assert res.status_code == 200
    assert res.data['pending_earning'] == '90.00'

    settlement = services.create_settlement_for_seller(seller=seller)
    assert settlement.status == Settlement.Status.PENDING
    services.mark_settlement_paid(settlement)
    rec.refresh_from_db()
    assert rec.status == CommissionRecord.Status.SETTLED

    api.force_authenticate(user=seller)
    res = api.get(reverse('commissions:seller-settlement-list'))
    assert res.status_code == 200
    assert len(res.data) == 1
    assert res.data[0]['reference'] == settlement.reference

    api.force_authenticate(user=admin)
    res = api.get(reverse('commissions:admin-settlement-list'))
    assert res.status_code == 200
    assert len(res.data) == 1
    res = api.get(reverse('commissions:admin-commission-list'))
    assert res.status_code == 200
    assert len(res.data) == 1
    assert res.data[0]['seller_name'] == seller.email


@pytest.mark.django_db
def test_admin_can_create_and_pay_settlement_via_api(customer, seller, admin, api):
    SellerProfile.objects.get_or_create(user=seller, defaults={'store_name': 'Seller', 'commission_rate': Decimal('10.00')})
    order, item = make_order(customer, seller, 'SS-C-3')
    services.ensure_commissions_for_paid_order(order)

    api.force_authenticate(user=admin)
    res = api.post(reverse('commissions:admin-settlement-list'), {'seller_id': seller.id}, format='json')
    assert res.status_code == 201
    assert res.data['status'] == Settlement.Status.PENDING
    assert res.data['seller_earning'] == '90.00'

    res = api.post(reverse('commissions:admin-settlement-pay', args=[res.data['id']]), {'note': 'Paid via bank transfer'}, format='json')
    assert res.status_code == 200
    assert res.data['status'] == Settlement.Status.PAID
    assert CommissionRecord.objects.filter(settlement_id=res.data['id'], status=CommissionRecord.Status.SETTLED).count() == 1


@pytest.mark.django_db
def test_refund_marks_commission_refunded(customer, seller):
    SellerProfile.objects.get_or_create(user=seller, defaults={'store_name': 'Seller', 'commission_rate': Decimal('10.00')})
    order, item = make_order(customer, seller, 'SS-C-2')
    services.ensure_commissions_for_paid_order(order)
    order.payment_status = Order.PaymentStatus.REFUNDED
    order.save(update_fields=['payment_status','updated_at'])
    assert services.mark_order_commissions_refunded(order) == 1
    assert CommissionRecord.objects.filter(order=order, status=CommissionRecord.Status.REFUNDED).count() == 1
