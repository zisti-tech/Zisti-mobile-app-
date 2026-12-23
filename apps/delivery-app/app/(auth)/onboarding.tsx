import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { COLORS } from '@zisti/shared';
import { DocumentUploadCard } from '../../components/DocumentUploadCard';
import { usePartnerAuthStore } from '../../store/partnerAuthStore';
import { onboardingService, getOnboardingApiBaseUrl } from '../../services/onboardingService';
import {
  OnboardingDirtySections,
  RemoteDocumentStatusMeta,
  mergeOnboardingDraft,
} from '../../utils/onboardingDraftHelpers';
import { pickDocumentOrImage, pickImageFromLibrary } from '../../utils/documentPicker';
import {
  BankPayoutData,
  DocumentSlotKey,
  DrivingLicenceData,
  OnboardingDocumentsMap,
  PersonalInfoData,
  VehicleDetailsData,
  VehicleType,
  maskAccountNumber,
  requiresMotorizedRegistration,
  validateBankDetails,
  validateDrivingLicence,
  validatePersonalInfo,
  validateProfilePhoto,
  validateVehicleDetails,
  validateVehicleDocuments,
} from '../../utils/onboardingValidation';
import { getPartnerApprovalCopy } from '../../utils/partnerAuthValidation';

const STEP_TITLES = [
  'Personal Information',
  'Vehicle Details',
  'Driving Licence',
  'Vehicle Documents',
  'Profile Photograph',
  'Bank / Payout Details',
  'Review & Submit',
  'Submission Status',
] as const;

export default function PartnerOnboardingScreen() {
  const router = useRouter();
  const { partner, accessToken, refreshAccountStatus } = usePartnerAuthStore();

  const [step, setStep] = useState(0);
  const [stepError, setStepError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [rejectionReasons, setRejectionReasons] = useState<string[]>([]);
  const [remoteDocStatuses, setRemoteDocStatuses] = useState<
    Partial<Record<DocumentSlotKey, RemoteDocumentStatusMeta>>
  >({});
  const dirtyRef = useRef<OnboardingDirtySections>({
    personal: false,
    vehicle: false,
    licence: false,
    bank: false,
  });

  const [personalInfo, _setPersonalInfo] = useState<PersonalInfoData>({
    fullName: partner?.name || '',
    verifiedPhone: partner?.phone || '',
    email: partner?.email || '',
    dob: '',
    address: '',
    city: '',
    state: '',
    pincode: '',
  });
  const setPersonalInfo: React.Dispatch<React.SetStateAction<PersonalInfoData>> = (val) => {
    dirtyRef.current.personal = true;
    _setPersonalInfo(val);
  };

  const [vehicleDetails, _setVehicleDetails] = useState<VehicleDetailsData>({
    vehicleType: 'MOTORCYCLE',
    registrationNumber: '',
    manufacturer: '',
    model: '',
    color: '',
  });
  const setVehicleDetails: React.Dispatch<React.SetStateAction<VehicleDetailsData>> = (val) => {
    dirtyRef.current.vehicle = true;
    _setVehicleDetails(val);
  };

  const [drivingLicence, _setDrivingLicence] = useState<DrivingLicenceData>({
    licenceNumber: '',
    issuingState: '',
    expiryDate: '',
  });
  const setDrivingLicence: React.Dispatch<React.SetStateAction<DrivingLicenceData>> = (val) => {
    dirtyRef.current.licence = true;
    _setDrivingLicence(val);
  };

  const [bankDetails, _setBankDetails] = useState<BankPayoutData>({
    accountHolderName: partner?.name || '',
    accountNumber: '',
    confirmAccountNumber: '',
    ifscCode: '',
    bankName: '',
  });
  const setBankDetails: React.Dispatch<React.SetStateAction<BankPayoutData>> = (val) => {
    dirtyRef.current.bank = true;
    _setBankDetails(val);
  };

  const [documents, setDocuments] = useState<OnboardingDocumentsMap>({});

  useEffect(() => {
    if (!getOnboardingApiBaseUrl() || !accessToken) return;
    let cancelled = false;
    void onboardingService.fetchOnboardingProfile({ accessToken }).then((res) => {
      if (cancelled || !res.ok || !res.data) return;
      const hydrated = mergeOnboardingDraft({
        currentPersonal: personalInfo,
        currentVehicle: vehicleDetails,
        currentLicence: drivingLicence,
        currentBank: bankDetails,
        dirty: dirtyRef.current,
        remotePayload: res.data,
      });
      _setPersonalInfo(hydrated.personalInfo);
      _setVehicleDetails(hydrated.vehicleDetails);
      _setDrivingLicence(hydrated.drivingLicence);
      _setBankDetails(hydrated.bankDetails);
      setRemoteDocStatuses(hydrated.remoteDocuments);
      if (hydrated.remoteRejectionReasons.length > 0) {
        setRejectionReasons(hydrated.remoteRejectionReasons);
      }
    });
    return () => {
      cancelled = true;
    };
    // Hydrate once on mount/token availability without overwriting newer local edits
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accessToken]);

  const handleSelectDoc = async (slot: DocumentSlotKey, allowPdf: boolean) => {
    setStepError(null);
    const res = await pickDocumentOrImage({ allowPdf });
    if (res.ok) {
      setDocuments((prev) => ({ ...prev, [slot]: res.file }));
    } else if (!res.cancelled && res.error) {
      setStepError(res.error);
    }
  };

  const handleSelectProfilePhoto = async (useCamera: boolean) => {
    setStepError(null);
    const res = await pickImageFromLibrary({ useCamera });
    if (res.ok) {
      setDocuments((prev) => ({ ...prev, profilePhoto: res.file }));
    } else if (!res.cancelled && res.error) {
      setStepError(res.error);
    }
  };

  const handleRemoveDoc = (slot: DocumentSlotKey) => {
    setDocuments((prev) => {
      const next = { ...prev };
      delete next[slot];
      return next;
    });
  };

  const validateCurrentStep = (): boolean => {
    setStepError(null);
    if (step === 0) {
      const res = validatePersonalInfo(personalInfo);
      if (!res.valid) {
        setStepError(res.errors[0]);
        return false;
      }
    } else if (step === 1) {
      const res = validateVehicleDetails(vehicleDetails);
      if (!res.valid) {
        setStepError(res.errors[0]);
        return false;
      }
    } else if (step === 2) {
      const res = validateDrivingLicence(drivingLicence, documents);
      if (!res.valid) {
        setStepError(res.errors[0]);
        return false;
      }
    } else if (step === 3) {
      const res = validateVehicleDocuments(vehicleDetails.vehicleType, documents);
      if (!res.valid) {
        setStepError(res.errors[0]);
        return false;
      }
    } else if (step === 4) {
      const res = validateProfilePhoto(documents);
      if (!res.valid) {
        setStepError(res.errors[0]);
        return false;
      }
    } else if (step === 5) {
      const res = validateBankDetails(bankDetails);
      if (!res.valid) {
        setStepError(res.errors[0]);
        return false;
      }
    }
    return true;
  };

  const handleNext = () => {
    if (!validateCurrentStep()) return;
    setStep((s) => Math.min(7, s + 1));
  };

  const handlePrevious = () => {
    setStepError(null);
    if (step === 0) {
      router.back();
      return;
    }
    setStep((s) => Math.max(0, s - 1));
  };

  const handleSubmitOnboarding = async () => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    setStepError(null);
    try {
      const slots = Object.keys(documents) as DocumentSlotKey[];
      for (const slot of slots) {
        const file = documents[slot];
        if (!file) continue;
        const uploadRes = await onboardingService.uploadPartnerDocument({
          accessToken,
          slot,
          file,
        });
        if (!uploadRes.ok) {
          setStepError(uploadRes.message);
          Alert.alert('Upload Unavailable', uploadRes.message);
          return;
        }
      }

      const submitRes = await onboardingService.submitOnboarding({
        accessToken,
        payload: {
          personalInfo,
          vehicleDetails,
          drivingLicence,
          bankDetails: {
            accountHolderName: bankDetails.accountHolderName.trim(),
            accountNumber: bankDetails.accountNumber.replace(/\s+/g, ''),
            ifscCode: bankDetails.ifscCode.trim().toUpperCase(),
            bankName: bankDetails.bankName.trim(),
          },
          documentSlots: slots,
        },
      });

      if (!submitRes.ok) {
        setStepError(submitRes.message);
        Alert.alert('Submission Unavailable', submitRes.message);
        return;
      }

      if (submitRes.data.rejectionReasons?.length) {
        setRejectionReasons(submitRes.data.rejectionReasons);
      }
      await refreshAccountStatus();
      setStep(7);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRefreshStatus = async () => {
    setIsSubmitting(true);
    try {
      const statusRes = await onboardingService.fetchOnboardingStatus({ accessToken });
      if (!statusRes.ok) {
        Alert.alert('Status Unavailable', statusRes.message);
        return;
      }
      if (statusRes.data.rejectionReasons?.length) {
        setRejectionReasons(statusRes.data.rejectionReasons);
      }
      await refreshAccountStatus();
    } finally {
      setIsSubmitting(false);
    }
  };

  const statusInfo = getPartnerApprovalCopy(partner?.accountStatus || 'DOCUMENTS_PENDING');

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <StatusBar style="dark" />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        {/* Header & Progress */}
        <View style={styles.header}>
          <TouchableOpacity onPress={handlePrevious} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={20} color={COLORS.textPrimary} />
          </TouchableOpacity>
          <View style={styles.headerCenter}>
            <Text style={styles.stepCounter}>Step {step + 1} of 8</Text>
            <Text style={styles.headerTitle}>{STEP_TITLES[step]}</Text>
          </View>
          <View style={{ width: 38 }} />
        </View>

        <View style={styles.progressTrack}>
          <View
            style={[
              styles.progressFill,
              { width: `${((step + 1) / 8) * 100}%` },
            ]}
          />
        </View>

        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {step === 0 && (
            <View style={styles.formSection}>
              <Text style={styles.label}>Full Name *</Text>
              <TextInput
                style={styles.input}
                placeholder="Enter full name"
                value={personalInfo.fullName}
                onChangeText={(v) => setPersonalInfo({ ...personalInfo, fullName: v })}
              />

              <Text style={styles.label}>Registered Mobile (Verified)</Text>
              <TextInput
                style={[styles.input, styles.inputReadOnly]}
                value={personalInfo.verifiedPhone || 'Not verified'}
                editable={false}
              />

              <Text style={styles.label}>Email Address *</Text>
              <TextInput
                style={styles.input}
                placeholder="partner@example.com"
                keyboardType="email-address"
                autoCapitalize="none"
                value={personalInfo.email}
                onChangeText={(v) => setPersonalInfo({ ...personalInfo, email: v })}
              />

              <Text style={styles.label}>Date of Birth (DD/MM/YYYY) *</Text>
              <TextInput
                style={styles.input}
                placeholder="DD/MM/YYYY"
                value={personalInfo.dob}
                onChangeText={(v) => setPersonalInfo({ ...personalInfo, dob: v })}
              />

              <Text style={styles.label}>Residential Address *</Text>
              <TextInput
                style={styles.input}
                placeholder="House / Street / Locality"
                value={personalInfo.address}
                onChangeText={(v) => setPersonalInfo({ ...personalInfo, address: v })}
              />

              <View style={styles.row}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.label}>City *</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="City"
                    value={personalInfo.city}
                    onChangeText={(v) => setPersonalInfo({ ...personalInfo, city: v })}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.label}>State *</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="State"
                    value={personalInfo.state}
                    onChangeText={(v) => setPersonalInfo({ ...personalInfo, state: v })}
                  />
                </View>
              </View>

              <Text style={styles.label}>6-Digit PIN Code *</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g. 560102"
                keyboardType="number-pad"
                maxLength={6}
                value={personalInfo.pincode}
                onChangeText={(v) => setPersonalInfo({ ...personalInfo, pincode: v })}
              />
            </View>
          )}

          {step === 1 && (
            <View style={styles.formSection}>
              <Text style={styles.label}>Vehicle Type *</Text>
              <View style={styles.chipRow}>
                {(['MOTORCYCLE', 'SCOOTER', 'BICYCLE', 'OTHER'] as VehicleType[]).map((vt) => (
                  <TouchableOpacity
                    key={vt}
                    style={[
                      styles.chip,
                      vehicleDetails.vehicleType === vt && styles.chipActive,
                    ]}
                    onPress={() => setVehicleDetails({ ...vehicleDetails, vehicleType: vt })}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        vehicleDetails.vehicleType === vt && styles.chipTextActive,
                      ]}
                    >
                      {vt}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              {requiresMotorizedRegistration(vehicleDetails.vehicleType) && (
                <>
                  <Text style={styles.label}>Registration Number *</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="e.g. KA01AB1234"
                    autoCapitalize="characters"
                    value={vehicleDetails.registrationNumber}
                    onChangeText={(v) =>
                      setVehicleDetails({ ...vehicleDetails, registrationNumber: v })
                    }
                  />
                </>
              )}

              <Text style={styles.label}>Manufacturer *</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g. Honda, Hero, TVS"
                value={vehicleDetails.manufacturer}
                onChangeText={(v) =>
                  setVehicleDetails({ ...vehicleDetails, manufacturer: v })
                }
              />

              <Text style={styles.label}>Model *</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g. Activa 6G"
                value={vehicleDetails.model}
                onChangeText={(v) => setVehicleDetails({ ...vehicleDetails, model: v })}
              />

              <Text style={styles.label}>Vehicle Colour *</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g. Black"
                value={vehicleDetails.color}
                onChangeText={(v) => setVehicleDetails({ ...vehicleDetails, color: v })}
              />
            </View>
          )}

          {step === 2 && (
            <View style={styles.formSection}>
              <Text style={styles.label}>Driving Licence Number *</Text>
              <TextInput
                style={styles.input}
                placeholder="Enter DL number"
                autoCapitalize="characters"
                value={drivingLicence.licenceNumber}
                onChangeText={(v) =>
                  setDrivingLicence({ ...drivingLicence, licenceNumber: v })
                }
              />

              <Text style={styles.label}>Issuing State *</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g. Karnataka"
                value={drivingLicence.issuingState}
                onChangeText={(v) =>
                  setDrivingLicence({ ...drivingLicence, issuingState: v })
                }
              />

              <Text style={styles.label}>Expiry Date (DD/MM/YYYY) *</Text>
              <TextInput
                style={styles.input}
                placeholder="DD/MM/YYYY"
                value={drivingLicence.expiryDate}
                onChangeText={(v) =>
                  setDrivingLicence({ ...drivingLicence, expiryDate: v })
                }
              />

              <DocumentUploadCard
                title="Driving Licence — Front"
                subtitle="JPG, PNG or WEBP image (max 5 MB)"
                file={documents.dlFront}
                onSelect={() => void handleSelectDoc('dlFront', false)}
                onReplace={() => void handleSelectDoc('dlFront', false)}
                onRemove={() => handleRemoveDoc('dlFront')}
              />

              <DocumentUploadCard
                title="Driving Licence — Back"
                subtitle="JPG, PNG or WEBP image (max 5 MB)"
                file={documents.dlBack}
                onSelect={() => void handleSelectDoc('dlBack', false)}
                onReplace={() => void handleSelectDoc('dlBack', false)}
                onRemove={() => handleRemoveDoc('dlBack')}
              />
            </View>
          )}

          {step === 3 && (
            <View style={styles.formSection}>
              {!requiresMotorizedRegistration(vehicleDetails.vehicleType) ? (
                <View style={styles.infoBanner}>
                  <Ionicons name="information-circle" size={18} color={COLORS.primary} />
                  <Text style={styles.infoBannerText}>
                    RC and motor insurance are not required for Bicycle partners. You may continue to the next step.
                  </Text>
                </View>
              ) : null}

              <DocumentUploadCard
                title="Registration Certificate (RC)"
                subtitle="Image or PDF (max 5 MB)"
                required={requiresMotorizedRegistration(vehicleDetails.vehicleType)}
                file={documents.vehicleRc}
                onSelect={() => void handleSelectDoc('vehicleRc', true)}
                onReplace={() => void handleSelectDoc('vehicleRc', true)}
                onRemove={() => handleRemoveDoc('vehicleRc')}
              />

              <DocumentUploadCard
                title="Vehicle Insurance"
                subtitle="Image or PDF (max 5 MB)"
                required={requiresMotorizedRegistration(vehicleDetails.vehicleType)}
                file={documents.vehicleInsurance}
                onSelect={() => void handleSelectDoc('vehicleInsurance', true)}
                onReplace={() => void handleSelectDoc('vehicleInsurance', true)}
                onRemove={() => handleRemoveDoc('vehicleInsurance')}
              />

              <DocumentUploadCard
                title="Additional Permit / Fitness"
                subtitle="Image or PDF (max 5 MB)"
                required={false}
                file={documents.vehiclePermit}
                onSelect={() => void handleSelectDoc('vehiclePermit', true)}
                onReplace={() => void handleSelectDoc('vehiclePermit', true)}
                onRemove={() => handleRemoveDoc('vehiclePermit')}
              />
            </View>
          )}

          {step === 4 && (
            <View style={styles.formSection}>
              <View style={styles.photoCard}>
                {documents.profilePhoto ? (
                  <Image
                    source={{ uri: documents.profilePhoto.uri }}
                    style={styles.profilePreview}
                  />
                ) : (
                  <View style={styles.profilePlaceholder}>
                    <Ionicons name="person-outline" size={44} color={COLORS.textMuted} />
                  </View>
                )}
                <Text style={styles.photoTitle}>Clear Front-Facing Photograph</Text>
                <Text style={styles.photoSub}>
                  Used for customer trust and partner verification (JPG/PNG, max 5 MB)
                </Text>

                <View style={styles.photoBtnRow}>
                  <TouchableOpacity
                    style={styles.photoActionBtn}
                    onPress={() => void handleSelectProfilePhoto(true)}
                  >
                    <Ionicons name="camera-outline" size={17} color={COLORS.primary} />
                    <Text style={styles.photoActionText}>Camera</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.photoActionBtn}
                    onPress={() => void handleSelectProfilePhoto(false)}
                  >
                    <Ionicons name="images-outline" size={17} color={COLORS.primary} />
                    <Text style={styles.photoActionText}>Gallery</Text>
                  </TouchableOpacity>
                </View>

                {documents.profilePhoto ? (
                  <TouchableOpacity
                    style={styles.removePhotoBtn}
                    onPress={() => handleRemoveDoc('profilePhoto')}
                  >
                    <Text style={styles.removePhotoText}>Remove Photograph</Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            </View>
          )}

          {step === 5 && (
            <View style={styles.formSection}>
              <View style={styles.infoBanner}>
                <Ionicons name="lock-closed-outline" size={18} color={COLORS.primary} />
                <Text style={styles.infoBannerText}>
                  Banking details are kept in memory for secure backend submission and are never stored in plain local storage.
                </Text>
              </View>

              <Text style={styles.label}>Account Holder Name *</Text>
              <TextInput
                style={styles.input}
                placeholder="Name as on bank passbook"
                value={bankDetails.accountHolderName}
                onChangeText={(v) =>
                  setBankDetails({ ...bankDetails, accountHolderName: v })
                }
              />

              <Text style={styles.label}>Bank Account Number *</Text>
              <TextInput
                style={styles.input}
                placeholder="9 to 18 digit account number"
                keyboardType="number-pad"
                secureTextEntry
                value={bankDetails.accountNumber}
                onChangeText={(v) =>
                  setBankDetails({ ...bankDetails, accountNumber: v.replace(/\D/g, '') })
                }
              />

              <Text style={styles.label}>Confirm Account Number *</Text>
              <TextInput
                style={styles.input}
                placeholder="Re-enter account number"
                keyboardType="number-pad"
                value={bankDetails.confirmAccountNumber}
                onChangeText={(v) =>
                  setBankDetails({
                    ...bankDetails,
                    confirmAccountNumber: v.replace(/\D/g, ''),
                  })
                }
              />

              <Text style={styles.label}>IFSC Code *</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g. SBIN0001234"
                autoCapitalize="characters"
                maxLength={11}
                value={bankDetails.ifscCode}
                onChangeText={(v) =>
                  setBankDetails({ ...bankDetails, ifscCode: v.toUpperCase() })
                }
              />

              <Text style={styles.label}>Bank Name (Optional)</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g. State Bank of India"
                value={bankDetails.bankName}
                onChangeText={(v) => setBankDetails({ ...bankDetails, bankName: v })}
              />
            </View>
          )}

          {step === 6 && (
            <View style={styles.formSection}>
              <View style={styles.reviewCard}>
                <Text style={styles.reviewHeading}>Personal Information</Text>
                <Text style={styles.reviewLine}>{personalInfo.fullName}</Text>
                <Text style={styles.reviewLine}>{personalInfo.verifiedPhone}</Text>
                <Text style={styles.reviewLine}>{personalInfo.email}</Text>
                <Text style={styles.reviewLine}>
                  {personalInfo.address}, {personalInfo.city}, {personalInfo.state} -{' '}
                  {personalInfo.pincode}
                </Text>
              </View>

              <View style={styles.reviewCard}>
                <Text style={styles.reviewHeading}>Vehicle & Licence</Text>
                <Text style={styles.reviewLine}>
                  {vehicleDetails.vehicleType}: {vehicleDetails.manufacturer}{' '}
                  {vehicleDetails.model} ({vehicleDetails.color})
                </Text>
                {vehicleDetails.registrationNumber ? (
                  <Text style={styles.reviewLine}>
                    Reg: {vehicleDetails.registrationNumber}
                  </Text>
                ) : null}
                <Text style={styles.reviewLine}>
                  DL: {drivingLicence.licenceNumber} ({drivingLicence.issuingState})
                </Text>
              </View>

              <View style={styles.reviewCard}>
                <Text style={styles.reviewHeading}>Documents Selected</Text>
                <Text style={styles.reviewLine}>
                  {Object.keys(documents).length} document(s) ready for upload
                </Text>
              </View>

              <View style={styles.reviewCard}>
                <Text style={styles.reviewHeading}>Payout Account (Masked)</Text>
                <Text style={styles.reviewLine}>{bankDetails.accountHolderName}</Text>
                <Text style={styles.reviewLine}>
                  Account: {maskAccountNumber(bankDetails.accountNumber)}
                </Text>
                <Text style={styles.reviewLine}>IFSC: {bankDetails.ifscCode}</Text>
              </View>
            </View>
          )}

          {step === 7 && (
            <View style={styles.formSection}>
              <View style={styles.photoCard}>
                <View style={styles.statusBadgeLarge}>
                  <Text style={styles.statusBadgeLargeText}>
                    {partner?.accountStatus || 'DOCUMENTS_PENDING'}
                  </Text>
                </View>
                <Text style={styles.photoTitle}>{statusInfo.title}</Text>
                <Text style={styles.photoSub}>{statusInfo.description}</Text>

                {rejectionReasons.length > 0 ? (
                  <View style={styles.rejectionBox}>
                    <Text style={styles.rejectionTitle}>Rejection Reasons</Text>
                    {rejectionReasons.map((reason, idx) => (
                      <Text key={idx} style={styles.rejectionLine}>
                        • {reason}
                      </Text>
                    ))}
                  </View>
                ) : null}

                <TouchableOpacity
                  style={styles.refreshStatusBtn}
                  onPress={() => void handleRefreshStatus()}
                  disabled={isSubmitting}
                >
                  {isSubmitting ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <Text style={styles.refreshStatusText}>Refresh Onboarding Status</Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          )}

          {stepError ? (
            <View style={styles.errorBanner}>
              <Ionicons name="alert-circle-outline" size={16} color="#DC2626" />
              <Text style={styles.errorBannerText}>{stepError}</Text>
            </View>
          ) : null}
        </ScrollView>

        {/* Bottom Navigation Footer */}
        {step < 7 && (
          <View style={styles.footer}>
            <TouchableOpacity style={styles.prevBtn} onPress={handlePrevious}>
              <Text style={styles.prevBtnText}>Previous</Text>
            </TouchableOpacity>

            {step < 6 ? (
              <TouchableOpacity style={styles.nextBtn} onPress={handleNext}>
                <Text style={styles.nextBtnText}>Continue</Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                style={[styles.nextBtn, isSubmitting && { opacity: 0.7 }]}
                disabled={isSubmitting}
                onPress={() => void handleSubmitOnboarding()}
              >
                {isSubmitting ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.nextBtnText}>Submit Onboarding</Text>
                )}
              </TouchableOpacity>
            )}
          </View>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8F9FA' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#FFFFFF',
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerCenter: { alignItems: 'center' },
  stepCounter: { fontSize: 11, fontWeight: '700', color: COLORS.primary },
  headerTitle: { fontSize: 16, fontWeight: '800', color: COLORS.textPrimary },
  progressTrack: { height: 4, backgroundColor: '#E5E7EB', width: '100%' },
  progressFill: { height: 4, backgroundColor: COLORS.primary },
  scrollContent: { padding: 16, paddingBottom: 28, gap: 14 },
  formSection: { gap: 10 },
  label: { fontSize: 13, fontWeight: '700', color: COLORS.textPrimary, marginTop: 4 },
  input: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#E5E7EB',
    borderRadius: 12,
    paddingHorizontal: 14,
    minHeight: 48,
    fontSize: 14.5,
    color: COLORS.textPrimary,
  },
  inputReadOnly: { backgroundColor: '#F3F4F6', color: COLORS.textMuted },
  row: { flexDirection: 'row', gap: 10 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 4 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#D1D5DB',
    backgroundColor: '#FFFFFF',
  },
  chipActive: { borderColor: COLORS.primary, backgroundColor: '#FEF2F2' },
  chipText: { fontSize: 12, fontWeight: '700', color: COLORS.textSecondary },
  chipTextActive: { color: COLORS.primary },
  infoBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 12,
    padding: 12,
    gap: 8,
  },
  infoBannerText: { flex: 1, fontSize: 12.5, color: '#7F1D1D', lineHeight: 18 },
  photoCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 20,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    gap: 10,
  },
  profilePreview: { width: 112, height: 112, borderRadius: 56, borderWidth: 2, borderColor: COLORS.primary },
  profilePlaceholder: {
    width: 112,
    height: 112,
    borderRadius: 56,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoTitle: { fontSize: 17, fontWeight: '800', color: COLORS.textPrimary, textAlign: 'center' },
  photoSub: { fontSize: 12.5, color: COLORS.textMuted, textAlign: 'center', lineHeight: 18 },
  photoBtnRow: { flexDirection: 'row', gap: 12, width: '100%', marginTop: 6 },
  photoActionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 44,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: COLORS.primary,
    backgroundColor: '#FEF2F2',
  },
  photoActionText: { fontSize: 13.5, fontWeight: '700', color: COLORS.primary },
  removePhotoBtn: { marginTop: 4, paddingVertical: 6 },
  removePhotoText: { fontSize: 12.5, fontWeight: '700', color: '#DC2626' },
  reviewCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    gap: 4,
  },
  reviewHeading: { fontSize: 13.5, fontWeight: '800', color: COLORS.primary, marginBottom: 4 },
  reviewLine: { fontSize: 13, color: COLORS.textPrimary, lineHeight: 18 },
  statusBadgeLarge: {
    backgroundColor: '#F3F4F6',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 8,
  },
  statusBadgeLargeText: { fontSize: 12, fontWeight: '800', color: COLORS.textPrimary },
  rejectionBox: {
    width: '100%',
    backgroundColor: '#FEF2F2',
    borderRadius: 10,
    padding: 12,
    gap: 4,
  },
  rejectionTitle: { fontSize: 13, fontWeight: '800', color: '#B91C1C' },
  rejectionLine: { fontSize: 12.5, color: '#7F1D1D' },
  refreshStatusBtn: {
    width: '100%',
    backgroundColor: COLORS.primary,
    minHeight: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
  refreshStatusText: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 10,
    padding: 12,
    gap: 8,
  },
  errorBannerText: { flex: 1, fontSize: 12.5, fontWeight: '600', color: '#B91C1C' },
  footer: {
    flexDirection: 'row',
    gap: 10,
    padding: 16,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#EEEEEE',
  },
  prevBtn: {
    flex: 1,
    minHeight: 48,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#D1D5DB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  prevBtnText: { fontSize: 14.5, fontWeight: '700', color: COLORS.textPrimary },
  nextBtn: {
    flex: 1.5,
    minHeight: 48,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nextBtnText: { fontSize: 14.5, fontWeight: '800', color: '#FFFFFF' },
});
