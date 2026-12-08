from django.test import TestCase
from django.contrib.auth.models import User
from django.utils import timezone
from rest_framework.test import APIClient
from rest_framework import status
from datetime import date, timedelta
from app.models import (
    Profile,
    Project,
    Role,
    Task,
    TaskStatus,
    TaskCategory,
    ProjectStatus,
)


class DashboardViewTests(TestCase):
    def setUp(self):
        self.client = APIClient()

        # Create Admin and Resource users
        self.admin_user = User.objects.create_user(
            username="admin", password="password", first_name="Admin", last_name="User"
        )
        self.admin_profile = Profile.objects.create(
            user=self.admin_user, role=Role.SUPER_ADMIN
        )

        self.resource_user = User.objects.create_user(
            username="resource", password="password", first_name="Nina", last_name="Das"
        )
        self.resource_profile = Profile.objects.create(
            user=self.resource_user, role=Role.RESOURCE
        )

        self.other_user = User.objects.create_user(
            username="other",
            password="password",
            first_name="Other",
            last_name="Resource",
        )
        self.other_profile = Profile.objects.create(
            user=self.other_user, role=Role.RESOURCE
        )

        # Create active project
        self.project = Project.objects.create(
            name="Project 1", status=ProjectStatus.ACTIVE
        )

        # Create some tasks:
        # Task 1: Complete, Category: Bug, Duration: 5 days, Assigned to resource (via FK)
        self.task1 = Task.objects.create(
            project=self.project,
            title="Task 1",
            status=TaskStatus.COMPLETE,
            category=TaskCategory.BUG,
            assignee=self.resource_user,
            start_date=date.today() - timedelta(days=10),
            end_date=date.today() - timedelta(days=5),
            closure_date=date.today(),
            duration_days=5,
        )

        # Task 2: Testing, Category: New Dev, Assigned to resource (via M2M assignees)
        self.task2 = Task.objects.create(
            project=self.project,
            title="Task 2",
            status=TaskStatus.TESTING,
            category=TaskCategory.NEW_DEVELOPMENT,
            start_date=date.today() - timedelta(days=5),
            end_date=date.today() - timedelta(days=2),
            delayed_days=4,
        )
        self.task2.assignees.add(self.resource_user)

        # Task 3: In Progress, Category: Rework, Assigned to other user (not linked to resource Nina Das)
        self.task3 = Task.objects.create(
            project=self.project,
            title="Task 3",
            status=TaskStatus.IN_PROGRESS,
            category=TaskCategory.REWORK,
            assignee=self.other_user,
            start_date=date.today() - timedelta(days=5),
            end_date=date.today() + timedelta(days=5),
        )

    def test_admin_dashboard_metrics(self):
        """Admin dashboard should see all global tasks and team workload."""
        self.client.force_authenticate(user=self.admin_user)
        response = self.client.get("/api/dashboard/")
        self.assertEqual(response.status_code, status.HTTP_200_OK)

        data = response.data
        self.assertTrue(data["is_admin"])

        # Verify status counts (should see tasks 1, 2, and 3)
        self.assertEqual(data["status_counts"]["COMPLETE"], 1)
        self.assertEqual(data["status_counts"]["TESTING"], 1)
        self.assertEqual(data["status_counts"]["IN_PROGRESS"], 1)

        # Verify category counts
        self.assertEqual(data["category_counts"]["BUG"], 1)
        self.assertEqual(data["category_counts"]["NEW_DEVELOPMENT"], 1)
        self.assertEqual(data["category_counts"]["REWORK"], 1)

        # Verify average duration & delay
        self.assertEqual(
            data["avg_duration"], 5.0
        )  # Task 1 is complete and has 5 days duration
        self.assertEqual(
            data["avg_delay"], 2.0
        )  # Task 2 has 2 days of real-time delay (end_date is today-2)

        # Verify stuck in testing bottleneck
        self.assertEqual(data["stuck_in_testing"], 1)  # Task 2 is TESTING

        # Verify team workload
        # Nina Das has 2 active tasks (task 1 is complete, task 2 is testing; wait, active tasks are non-complete, non-deleted).
        # Task 2 is TESTING (active) -> assigned to Nina Das (resource).
        # Task 3 is IN_PROGRESS (active) -> assigned to other_user.
        workload = {item["name"]: item["task_count"] for item in data["team_workload"]}
        self.assertEqual(workload.get("Nina Das"), 1)
        self.assertEqual(workload.get("Other Resource"), 1)

        # Verify employee task distribution
        emp_dist = {item["name"]: item for item in data["employee_distribution"]}
        # Nina Das has Task 1 (completed) and Task 2 (testing/delayed by 4 days)
        nina_stats = emp_dist.get("Nina Das")
        self.assertIsNotNone(nina_stats)
        self.assertEqual(nina_stats["role"], "Resource")
        self.assertEqual(nina_stats["completed"], 1)
        self.assertEqual(nina_stats["delayed"], 1)
        self.assertEqual(nina_stats["open_on_track"], 0)
        self.assertEqual(nina_stats["total_assigned"], 2)
        self.assertEqual(nina_stats["performance"], 50)  # 1/2 * 100

        # Verify global timeliness stats
        t_stats = data["timeliness_stats"]
        self.assertEqual(t_stats["open_total"], 2)  # Task 2, Task 3
        self.assertEqual(t_stats["open_on_track"], 1)  # Task 3
        self.assertEqual(t_stats["open_delayed"], 1)  # Task 2
        self.assertEqual(t_stats["completed_on_time"], 0)
        self.assertEqual(t_stats["completed_late"], 1)  # Task 1

    def test_resource_dashboard_metrics_scoped(self):
        """Resource (Nina Das) should see metrics scoped ONLY to tasks they are linked to."""
        self.client.force_authenticate(user=self.resource_user)
        response = self.client.get("/api/dashboard/")
        self.assertEqual(response.status_code, status.HTTP_200_OK)

        data = response.data
        self.assertFalse(data["is_admin"])
        self.assertEqual(data["team_workload"], [])  # Hidden / empty for resources
        self.assertEqual(
            data.get("employee_distribution"), []
        )  # Hidden / empty for resources

        # Scoped tasks: resource should see Task 1 (assignee=resource) and Task 2 (assignees M2M includes resource).
        # Resource should NOT see Task 3.
        self.assertEqual(data["status_counts"]["COMPLETE"], 1)
        self.assertEqual(data["status_counts"]["TESTING"], 1)
        self.assertEqual(data["status_counts"].get("IN_PROGRESS", 0), 0)

        # Scoped Category breakdown
        self.assertEqual(data["category_counts"]["BUG"], 1)
        self.assertEqual(data["category_counts"]["NEW_DEVELOPMENT"], 1)
        self.assertEqual(data["category_counts"].get("REWORK", 0), 0)

        # Scoped stuck in testing bottleneck
        self.assertEqual(data["stuck_in_testing"], 1)

        # Scoped average duration & delay
        self.assertEqual(data["avg_duration"], 5.0)
        self.assertEqual(data["avg_delay"], 2.0)

        # Scoped timeliness stats
        t_stats = data["timeliness_stats"]
        self.assertEqual(t_stats["open_total"], 1)  # Task 2
        self.assertEqual(t_stats["open_on_track"], 0)
        self.assertEqual(t_stats["open_delayed"], 1)  # Task 2
        self.assertEqual(t_stats["completed_on_time"], 0)
        self.assertEqual(t_stats["completed_late"], 1)  # Task 1

    def test_dashboard_weekly_trend_boundary_logic(self):
        """Verify 7-day boundary logic, matching of weekly glance and trend data, and date boundary inclusions."""
        self.client.force_authenticate(user=self.admin_user)

        # Clear existing tasks to have a clean slate for boundary testing
        Task.objects.all().delete()

        # 1. Task created exactly on trend_start (should be INCLUDED)
        task_on_boundary = Task.objects.create(
            project=self.project,
            title="Boundary Task In",
            status=TaskStatus.IN_PROGRESS,
            category=TaskCategory.BUG,
        )
        Task.objects.filter(pk=task_on_boundary.pk).update(
            created_at=timezone.now() - timedelta(days=6)
        )

        # 2. Task created day before trend_start (should be EXCLUDED)
        task_before_boundary = Task.objects.create(
            project=self.project,
            title="Boundary Task Out",
            status=TaskStatus.IN_PROGRESS,
            category=TaskCategory.BUG,
        )
        Task.objects.filter(pk=task_before_boundary.pk).update(
            created_at=timezone.now() - timedelta(days=7)
        )

        response = self.client.get("/api/dashboard/")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        data = response.data

        # Verify 7 days exactly
        self.assertEqual(len(data["completion_trend"]), 7)

        # Verify total added in weekly glance matches sum of created in completion trend
        weekly_added = data["weekly_glance"]["added"]
        trend_created_sum = sum(day["created"] for day in data["completion_trend"])
        self.assertEqual(weekly_added, trend_created_sum)

        # Task on boundary must be included, before boundary must be excluded
        self.assertEqual(weekly_added, 1)

    def test_restore_task_preserves_previous_status(self):
        """Archiving a task and restoring it should preserve its original status (e.g., TESTING)."""
        self.client.force_authenticate(user=self.admin_user)

        # task2 in setUp has status = TESTING
        self.assertEqual(self.task2.status, TaskStatus.TESTING)

        # Archive (delete) task2
        delete_response = self.client.delete(f"/api/tasks/{self.task2.id}/")
        self.assertEqual(delete_response.status_code, status.HTTP_200_OK)

        self.task2.refresh_from_db()
        self.assertEqual(self.task2.status, TaskStatus.DELETED)
        self.assertEqual(self.task2.previous_status, TaskStatus.TESTING)

        # Restore task2
        restore_response = self.client.post(f"/api/tasks/{self.task2.id}/restore/")
        self.assertEqual(restore_response.status_code, status.HTTP_200_OK)

        self.task2.refresh_from_db()
        self.assertEqual(self.task2.status, TaskStatus.TESTING)

    def test_future_start_date_duration_is_none(self):
        """Tasks with future start dates should return None for duration_days."""
        future_task = Task.objects.create(
            project=self.project,
            title="Future Task",
            status=TaskStatus.TODO,
            start_date=date.today() + timedelta(days=5),
            end_date=date.today() + timedelta(days=10),
        )
        self.client.force_authenticate(user=self.admin_user)
        response = self.client.get(f"/api/tasks/{future_task.id}/")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIsNone(response.data["duration_days"])


class ForgotPasswordTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.user = User.objects.create_user(
            username="testuser", email="testuser@example.com", password="oldpassword123"
        )

    def test_forgot_password_and_reset_flow(self):
        # Step 1: Request OTP
        response = self.client.post(
            "/api/auth/forgot-password/", {"email": "testuser@example.com"}
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertTrue(response.data["status"])
        otp_code = response.data["otp"]
        self.assertTrue(otp_code.isdigit())

        # Step 2: Reset Password using OTP
        reset_response = self.client.post(
            "/api/auth/reset-password/",
            {
                "email": "testuser@example.com",
                "otp": otp_code,
                "new_password": "newpassword456",
            },
        )
        self.assertEqual(reset_response.status_code, status.HTTP_200_OK)
        self.assertTrue(reset_response.data["status"])

        # Step 3: Verify new password login works
        login_response = self.client.post(
            "/api/auth/token/",
            {"email": "testuser@example.com", "password": "newpassword456"},
        )
        self.assertEqual(login_response.status_code, status.HTTP_200_OK)
