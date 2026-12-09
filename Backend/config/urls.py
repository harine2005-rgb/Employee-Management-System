from django.conf import settings
from django.contrib import admin
from django.http import JsonResponse
from django.urls import include, path, re_path
from django.views.generic import RedirectView
from django.views.static import serve


def home(request):
    return JsonResponse({
        "message": "Employee Management System API is running successfully!",
        "status": "Success"
    })


FRONTEND_DIR = settings.BASE_DIR.parent / 'Frontend'


urlpatterns = [
    path('', home, name='home'),
    path('admin/', admin.site.urls),
    path('api/', include('employees.urls')),

    path('app/', RedirectView.as_view(url='/app/login.html')),
    re_path(r'^app/(?P<path>.*)$', serve, {'document_root': FRONTEND_DIR}),
]
