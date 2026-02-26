from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):

    dependencies = [
        ("core", "0009_remove_prescription_dosage_and_more"),
    ]

    operations = [
        migrations.CreateModel(
            name="DayAvailabilityOverride",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("date", models.DateField()),
                ("start_time", models.TimeField()),
                ("end_time", models.TimeField()),
                ("is_active", models.BooleanField(default=True)),
                ("doctor", models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name="day_availability_overrides", to="core.doctor")),
            ],
            options={
                "ordering": ["doctor", "date", "start_time"],
            },
        ),
        migrations.AddIndex(
            model_name="dayavailabilityoverride",
            index=models.Index(fields=["doctor", "date"], name="core_dayava_doctor__5354da_idx"),
        ),
    ]
