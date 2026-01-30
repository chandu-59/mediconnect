from rest_framework import routers
from .views import *
from django.urls import path

router = routers.DefaultRouter()
router.register('doctors', DoctorViewSet)
router.register('appointments', AppointmentViewSet, basename='appointments')
router.register('availabilities', AvailabilityViewSet, basename='availabilities')
router.register(
    'patients-timeline',
    AllPatientsTimelineViewSet,
    basename='patients-timeline'
)

urlpatterns = router.urls

urlpatterns = router.urls + [

    

    # Patient-specific
    path(
        'patients/<int:patient_id>/casesheets/',
        CaseSheetViewSet.as_view({'get': 'list', 'post': 'create'}),
        name='patient-casesheets'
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
]