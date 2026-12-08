import django_filters

from .models import Task


class MultiValueFilter(django_filters.Filter):
    """
    Supports:

    ?status=NEW
    ?status=NEW&status=IN_PROGRESS

    ?priority=CRITICAL
    ?priority=CRITICAL&priority=HIGH

    ?assignee=1
    ?assignee=1&assignee=2&assignee=3
    """

    def __init__(self, *args, param_name=None, **kwargs):
        super().__init__(*args, **kwargs)
        self.param_name = param_name

    def filter(self, qs, value):
        request = getattr(self.parent, "request", None)

        if not request:
            return qs

        values = request.GET.getlist(self.param_name)

        values = [v for v in values if str(v).strip()]

        if not values:
            return qs

        return qs.filter(**{f"{self.field_name}__in": values}).distinct()


class TaskFilter(django_filters.FilterSet):
    project = MultiValueFilter(
        field_name="project_id",
        param_name="project",
    )

    assignee = MultiValueFilter(
        field_name="assignees__id",
        param_name="assignee",
    )

    reviewer = MultiValueFilter(
        field_name="reviewers__id",
        param_name="reviewer",
    )

    status = MultiValueFilter(
        field_name="status",
        param_name="status",
    )

    priority = MultiValueFilter(
        field_name="priority",
        param_name="priority",
    )

    class Meta:
        model = Task
        fields = [
            "project",
            "assignee",
            "reviewer",
            "status",
            "priority",
        ]
