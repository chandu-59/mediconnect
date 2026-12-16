from rest_framework import routers
from rest_framework.permissions import AllowAny
from .views import *
from django.urls import path


class PublicAPIRootView(routers.APIRootView):
    permission_classes = [AllowAny]


class PublicDefaultRouter(routers.DefaultRouter):
    APIRootView = PublicAPIRootView


router = PublicDefaultRouter()
router.register('doctors', DoctorViewSet)
router.register('appointments', AppointmentViewSet, basename='appointments')
router.register('availabilities', AvailabilityViewSet, basename='availabilities')
router.register('availability-overrides', DayAvailabilityOverrideViewSet, basename='availability-overrides')
router.register(
    'patients-timeline',
    AllPatientsTimelineViewSet,
    basename='patients-timeline'
)

api_root_view = router.get_api_root_view()
router.include_root_view = False

urlpatterns = router.urls + [

    path('medi-kit/', PatientMediKitView.as_view(), name='patient-medi-kit'),
    path('medi-kits/', DoctorMediKitView.as_view(), name='doctor-medi-kits'),
    path('medi-kits/<int:pk>/fulfill/', FulfillMediKitView.as_view(), name='fulfill-medi-kit'),
    path('notifications/', NotificationListView.as_view(), name='notifications'),
    path('notifications/read-all/', NotificationReadAllView.as_view(), name='notifications-read-all'),
    path('notifications/<int:pk>/read/', NotificationReadView.as_view(), name='notification-read'),

    # Patient-specific
    path(
        'patients/<int:patient_id>/casesheets/',
        CaseSheetViewSet.as_view({'get': 'list', 'post': 'create'}),
        name='patient-casesheets'
    ),
    path(
        'casesheets/<int:pk>/',
        CaseSheetViewSet.as_view({'get': 'retrieve'}),
        name='casesheet-detail'
    ),
    path(
        'casesheets/<int:case_sheet_id>/followups/',
        FollowUpViewSet.as_view({'get': 'list', 'post': 'create'}),
        name='casesheet-followups'
    ),

    path(
        'patients/<int:patient_id>/timeline/',
        PatientTimelineViewSet.as_view({'get': 'list'}),
        name='patient-timeline'
    ),

    path(
        'patients/<int:patient_id>/prescriptions/',
        PrescriptionHistoryViewSet.as_view({'get': 'list'}),
        name='patient-prescriptions'
    ),

    path('patients/<int:patient_id>/chiefcomplaints/', 
         ChiefComplaintViewSet.as_view({'get': 'list', 'post': 'create'}), 
         name='chiefcomplaints/', 
         ),
    path(
        'complaints/<int:complaint_id>/prescriptions/',
        PrescriptionViewSet.as_view({'get': 'list', 'post': 'create'}),
        name='complaint-prescriptions'
    ),
]
