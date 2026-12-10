import os
from django.core.wsgi import get_wsgi_application

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings')

application = get_wsgi_application()

# Creates the database tables and your login when the server starts
_username = 'admin'
_password = 'CHANGE-THIS-PASSWORD'

try:
    from django.core.management import call_command
    from django.contrib.auth import get_user_model

    call_command('migrate', interactive=False, verbosity=0)
    User = get_user_model()
    if not User.objects.filter(username=_username).exists():
        User.objects.create_superuser(username=_username, password=_password, email='')
except Exception as e:
    print('Admin setup skipped:', e)
