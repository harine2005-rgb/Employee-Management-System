import os
from django.core.wsgi import get_wsgi_application

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings')

application = get_wsgi_application()

# Create the admin account when the server starts (only if set in Render)
_username = os.environ.get('DJANGO_SUPERUSER_USERNAME')
_password = os.environ.get('DJANGO_SUPERUSER_PASSWORD')

if _username and _password:
    try:
        from django.core.management import call_command
        from django.contrib.auth import get_user_model

        call_command('migrate', interactive=False, verbosity=0)
        User = get_user_model()
        if not User.objects.filter(username=_username).exists():
            User.objects.create_superuser(
                username=_username,
                password=_password,
                email=os.environ.get('DJANGO_SUPERUSER_EMAIL', ''),
            )
    except Exception as e:
        print('Admin setup skipped:', e)
