"""
Canvas App — Initial Migration
"""
import uuid
import django.core.validators
import django.db.models.deletion
from django.conf import settings
from django.db import migrations, models


class Migration(migrations.Migration):

    initial = True

    dependencies = [
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
    ]

    operations = [
        migrations.CreateModel(
            name='Drawing',
            fields=[
                ('id', models.UUIDField(default=uuid.uuid4, editable=False, primary_key=True, serialize=False)),
                ('title', models.CharField(blank=True, default='Untitled Drawing', max_length=200)),
                ('image', models.ImageField(
                    help_text='The drawing image file (PNG/JPEG).',
                    upload_to='drawings/%Y/%m/',
                    validators=[django.core.validators.FileExtensionValidator(allowed_extensions=['png', 'jpg', 'jpeg'])]
                )),
                ('thumbnail', models.ImageField(blank=True, help_text='Auto-generated thumbnail.', null=True, upload_to='thumbnails/%Y/%m/')),
                ('width', models.PositiveIntegerField(default=1280)),
                ('height', models.PositiveIntegerField(default=720)),
                ('file_size', models.PositiveIntegerField(default=0, help_text='File size in bytes.')),
                ('status', models.CharField(
                    choices=[('active', 'Active'), ('archived', 'Archived')],
                    db_index=True,
                    default='active',
                    max_length=10
                )),
                ('is_deleted', models.BooleanField(db_index=True, default=False)),
                ('created_at', models.DateTimeField(auto_now_add=True, db_index=True)),
                ('updated_at', models.DateTimeField(auto_now=True)),
                ('owner', models.ForeignKey(
                    db_index=True,
                    on_delete=django.db.models.deletion.CASCADE,
                    related_name='drawings',
                    to=settings.AUTH_USER_MODEL
                )),
            ],
            options={
                'verbose_name': 'Drawing',
                'verbose_name_plural': 'Drawings',
                'db_table': 'canvas_drawing',
                'ordering': ['-created_at'],
            },
        ),
        migrations.AddIndex(
            model_name='drawing',
            index=models.Index(fields=['owner', '-created_at'], name='canvas_draw_owner_id_idx'),
        ),
        migrations.AddIndex(
            model_name='drawing',
            index=models.Index(fields=['owner', 'is_deleted'], name='canvas_draw_owner_del_idx'),
        ),
    ]
