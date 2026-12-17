import django.db.models.deletion
from django.conf import settings
from django.db import migrations, models


class Migration(migrations.Migration):

    initial = True

    dependencies = [
        ('orders', '0003_order_shipping_fields'),
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
    ]

    operations = [
        migrations.CreateModel(
            name='Settlement',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('reference', models.CharField(max_length=32, unique=True)),
                ('status', models.CharField(choices=[('pending', 'Pending'), ('paid', 'Paid'), ('cancelled', 'Cancelled')], db_index=True, default='pending', max_length=20)),
                ('currency', models.CharField(default='INR', max_length=3)),
                ('gross_amount', models.DecimalField(decimal_places=2, default=0, max_digits=12)),
                ('commission_amount', models.DecimalField(decimal_places=2, default=0, max_digits=12)),
                ('seller_earning', models.DecimalField(decimal_places=2, default=0, max_digits=12)),
                ('note', models.CharField(blank=True, max_length=255)),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('updated_at', models.DateTimeField(auto_now=True)),
                ('paid_at', models.DateTimeField(blank=True, null=True)),
                ('seller', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='settlements', to=settings.AUTH_USER_MODEL)),
            ],
            options={'ordering': ('-created_at', '-id')},
        ),
        migrations.CreateModel(
            name='CommissionRecord',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('currency', models.CharField(default='INR', max_length=3)),
                ('gross_amount', models.DecimalField(decimal_places=2, max_digits=12)),
                ('commission_rate', models.DecimalField(decimal_places=2, max_digits=5)),
                ('commission_amount', models.DecimalField(decimal_places=2, max_digits=12)),
                ('seller_earning', models.DecimalField(decimal_places=2, max_digits=12)),
                ('status', models.CharField(choices=[('pending', 'Pending'), ('settled', 'Settled'), ('refunded', 'Refunded')], db_index=True, default='pending', max_length=20)),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('updated_at', models.DateTimeField(auto_now=True)),
                ('order', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='commission_records', to='orders.order')),
                ('order_item', models.OneToOneField(on_delete=django.db.models.deletion.CASCADE, related_name='commission_record', to='orders.orderitem')),
                ('seller', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='commission_records', to=settings.AUTH_USER_MODEL)),
                ('settlement', models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name='records', to='commissions.settlement')),
            ],
            options={'ordering': ('-created_at', '-id')},
        ),
        migrations.AddIndex(model_name='settlement', index=models.Index(fields=['seller', '-created_at'], name='commissions_seller__c2d8f4_idx')),
        migrations.AddIndex(model_name='settlement', index=models.Index(fields=['status', '-created_at'], name='commissions_status_2f3d0a_idx')),
        migrations.AddIndex(model_name='commissionrecord', index=models.Index(fields=['seller', '-created_at'], name='commissions_seller__7a1a2b_idx')),
        migrations.AddIndex(model_name='commissionrecord', index=models.Index(fields=['order', '-created_at'], name='commissions_order_i_4b2c1d_idx')),
        migrations.AddIndex(model_name='commissionrecord', index=models.Index(fields=['status', '-created_at'], name='commissions_status_8d9e0f_idx')),
        migrations.AddConstraint(model_name='commissionrecord', constraint=models.CheckConstraint(condition=models.Q(('gross_amount__gte', 0)), name='commission_gross_gte_0')),
        migrations.AddConstraint(model_name='commissionrecord', constraint=models.CheckConstraint(condition=models.Q(('commission_amount__gte', 0)), name='commission_amount_gte_0')),
        migrations.AddConstraint(model_name='commissionrecord', constraint=models.CheckConstraint(condition=models.Q(('seller_earning__gte', 0)), name='commission_earning_gte_0')),
    ]
