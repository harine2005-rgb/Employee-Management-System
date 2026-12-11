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


# Adds sample employees, attendance and leave (only when there are no employees yet)
def _add_demo_data():
    from datetime import date, time, timedelta
    from django.apps import apps

    Employee = apps.get_model('employees', 'Employee')

    if Employee.objects.exists():
        return

    today = date.today()

    people = [
        ("Priya Sharma", "priya.sharma@example.com", "9876543210", "HR", "HR Manager", 55000, 400, "Active"),
        ("Arun Kumar", "arun.kumar@example.com", "9876543211", "IT", "Software Engineer", 65000, 300, "Active"),
        ("Divya Lakshmi", "divya.lakshmi@example.com", "9876543212", "IT", "Python Developer", 60000, 200, "Active"),
        ("Rahul Verma", "rahul.verma@example.com", "9876543213", "Finance", "Accountant", 48000, 150, "Active"),
        ("Sneha Reddy", "sneha.reddy@example.com", "9876543214", "Marketing", "Marketing Executive", 45000, 90, "Active"),
        ("Karthik Raj", "karthik.raj@example.com", "9876543215", "Sales", "Sales Executive", 42000, 60, "Active"),
        ("Meena Iyer", "meena.iyer@example.com", "9876543216", "Finance", "Finance Analyst", 52000, 8, "Active"),
        ("Vijay Anand", "vijay.anand@example.com", "9876543217", "Sales", "Sales Manager", 58000, 3, "Active"),
        ("Anitha Devi", "anitha.devi@example.com", "9876543218", "HR", "HR Assistant", 35000, 500, "Inactive"),
    ]

    employees = []
    for name, email, phone, dept, desig, salary, days_ago, status in people:
        employees.append(Employee.objects.create(
            name=name,
            email=email,
            phone=phone,
            department=dept,
            designation=desig,
            salary=salary,
            joining_date=today - timedelta(days=days_ago),
            status=status,
        ))

    # Attendance for the last 10 weekdays
    try:
        Attendance = apps.get_model('employees', 'Attendance')
        day = today
        counted = 0
        while counted < 10:
            if day.weekday() < 5:
                for index, emp in enumerate(employees):
                    if emp.status != 'Active':
                        continue
                    pattern = (index + counted) % 7
                    if pattern == 5:
                        values = {'status': 'Absent'}
                    elif pattern == 6:
                        values = {'status': 'Leave'}
                    else:
                        values = {
                            'status': 'Present',
                            'check_in': time(9, 0 + (index * 3) % 30),
                            'check_out': time(17, 30),
                        }
                    Attendance.objects.get_or_create(
                        employee=emp, date=day, defaults=values
                    )
                counted += 1
            day -= timedelta(days=1)
    except Exception as e:
        print('Demo attendance skipped:', e)

    # Leave requests
    try:
        LeaveRequest = apps.get_model('employees', 'LeaveRequest')
        leaves = [
            (employees[1], 'Casual', 3, 4, 'Family function', 'Pending', ''),
            (employees[2], 'Sick', -5, -4, 'Fever and rest', 'Approved', 'Get well soon'),
            (employees[3], 'Paid', 10, 14, 'Vacation', 'Approved', 'Enjoy your trip'),
            (employees[4], 'Unpaid', 6, 7, 'Personal work', 'Pending', ''),
            (employees[5], 'Casual', -10, -10, 'Bank work', 'Rejected', 'Team deadline that day'),
        ]
        for emp, kind, start_offset, end_offset, reason, status, remarks in leaves:
            LeaveRequest.objects.create(
                employee=emp,
                leave_type=kind,
                start_date=today + timedelta(days=start_offset),
                end_date=today + timedelta(days=end_offset),
                reason=reason,
                status=status,
                remarks=remarks,
            )
    except Exception as e:
        print('Demo leave requests skipped:', e)


# Adds sample payslips for the last 3 months (only when there are no payslips yet)
def _add_demo_payroll():
    import calendar
    from datetime import date, timedelta
    from decimal import Decimal, ROUND_HALF_UP
    from django.apps import apps
    from django.db import models

    Employee = apps.get_model('employees', 'Employee')
    Payroll = apps.get_model('employees', 'Payroll')

    if Payroll.objects.exists() or not Employee.objects.exists():
        return

    field_names = {f.name for f in Payroll._meta.get_fields()}
    month_is_date = isinstance(Payroll._meta.get_field('month'), models.DateField)

    # The last 3 full months
    months = []
    cursor = date.today().replace(day=1)
    for _ in range(3):
        cursor = (cursor - timedelta(days=1)).replace(day=1)
        months.append(cursor)

    def weekdays_in(first_day):
        last = calendar.monthrange(first_day.year, first_day.month)[1]
        return sum(
            1 for d in range(1, last + 1)
            if date(first_day.year, first_day.month, d).weekday() < 5
        )

    cents = Decimal('0.01')

    for month_number, first_day in enumerate(months):
        working = weekdays_in(first_day)

        for index, emp in enumerate(Employee.objects.filter(status='Active').order_by('id')):
            absent = (index + month_number) % 3
            leave = (index + month_number) % 2
            unpaid = 1 if (index + month_number) % 4 == 0 else 0
            present = max(working - absent - leave - unpaid, 0)

            base = Decimal(str(emp.salary))
            per_day = base / Decimal(working)
            deduction = (per_day * Decimal(absent + unpaid)).quantize(cents, rounding=ROUND_HALF_UP)
            net = (base - deduction).quantize(cents, rounding=ROUND_HALF_UP)

            values = {
                'employee': emp,
                'month': first_day if month_is_date else first_day.strftime('%Y-%m'),
                'working_days': working,
                'present_days': present,
                'absent_days': absent,
                'leave_days': leave,
                'unpaid_leave_days': unpaid,
                'base_salary': base,
                'deduction': deduction,
                'net_pay': net,
            }

            try:
                Payroll.objects.create(**{k: v for k, v in values.items() if k in field_names})
            except Exception as e:
                print('Demo payslip skipped:', e)


try:
    _add_demo_data()
except Exception as e:
    print('Demo data skipped:', e)

try:
    _add_demo_payroll()
except Exception as e:
    print('Demo payroll skipped:', e)
