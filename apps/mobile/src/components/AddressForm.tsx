import React, { useState, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Image,
  TouchableOpacity,
  type ViewStyle,
} from 'react-native';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';
import { HBTextInput, type TextInputInstance } from './HBTextInput';
import { HBButton } from './HBButton';
import { HBAlert } from './HBAlert';
import { AddressSearch } from './AddressSearch';
import { getCoverage, isServiceable, FALLBACK_NOT_SERVICEABLE } from '../services/coverage';
import { MapPicker, type PickedLocation } from './MapPicker';
import { geoapifyEnabled, staticMapUrl } from '../services/geoapify';
import type { CreateCustomerAddressPayload, CustomerAddress } from '../types/customer.types';

export interface AddressFormProps {
  initialValues?: Partial<CustomerAddress> | null;
  onSubmit: (values: CreateCustomerAddressPayload) => Promise<void> | void;
  onCancel?: () => void;
  isLoading?: boolean;
  serverError?: string | null;
  submitButtonText?: string;
  style?: ViewStyle;
  testID?: string;
}

const PIN_CODE_REGEX = /^[1-9][0-9]{5}$/;

export const AddressForm: React.FC<AddressFormProps> = ({
  initialValues,
  onSubmit,
  onCancel,
  isLoading = false,
  serverError = null,
  submitButtonText = 'Save Address',
  style,
  testID = 'address-form',
}) => {
  const [label, setLabel] = useState(initialValues?.label || 'Home');
  const [recipientName, setRecipientName] = useState(initialValues?.recipientName || '');
  const [recipientPhone, setRecipientPhone] = useState(initialValues?.recipientPhone || '');
  const [addressLine1, setAddressLine1] = useState(initialValues?.addressLine1 || '');
  const [addressLine2, setAddressLine2] = useState(initialValues?.addressLine2 || '');
  const [landmark, setLandmark] = useState(initialValues?.landmark || '');
  const [city, setCity] = useState(initialValues?.city || '');
  const [stateName, setStateName] = useState(initialValues?.state || '');
  const [postalCode, setPostalCode] = useState(initialValues?.postalCode || '');
  const [isDefault, setIsDefault] = useState(initialValues?.isDefault ?? false);
  const [pin, setPin] = useState<{ lat: number; lon: number } | null>(
    initialValues?.latitude != null && initialValues?.longitude != null
      ? { lat: initialValues.latitude, lon: initialValues.longitude }
      : null
  );
  const [mapOpen, setMapOpen] = useState(false);

  const applyPlace = (p: PickedLocation) => {
    setPin({ lat: p.lat, lon: p.lon });
    if (p.addressLine1) setAddressLine1(p.addressLine1);
    if (p.city) setCity(p.city);
    if (p.state) setStateName(p.state);
    if (p.postalCode) setPostalCode(p.postalCode);
  };

  const [validationError, setValidationError] = useState<string | null>(null);
  const [prevInitialValues, setPrevInitialValues] = useState(initialValues);

  if (initialValues !== prevInitialValues) {
    setPrevInitialValues(initialValues);
    setLabel(initialValues?.label || 'Home');
    setRecipientName(initialValues?.recipientName || '');
    setRecipientPhone(initialValues?.recipientPhone || '');
    setAddressLine1(initialValues?.addressLine1 || '');
    setAddressLine2(initialValues?.addressLine2 || '');
    setLandmark(initialValues?.landmark || '');
    setCity(initialValues?.city || '');
    setStateName(initialValues?.state || '');
    setPostalCode(initialValues?.postalCode || '');
    setIsDefault(initialValues?.isDefault ?? false);
    setValidationError(null);
  }

  // Focus refs for chaining
  const recipientNameRef = useRef<TextInputInstance>(null);
  const recipientPhoneRef = useRef<TextInputInstance>(null);
  const addressLine1Ref = useRef<TextInputInstance>(null);
  const addressLine2Ref = useRef<TextInputInstance>(null);
  const landmarkRef = useRef<TextInputInstance>(null);
  const cityRef = useRef<TextInputInstance>(null);
  const stateRef = useRef<TextInputInstance>(null);
  const postalCodeRef = useRef<TextInputInstance>(null);

  const validate = (): string | null => {
    if (!recipientName.trim() || recipientName.trim().length < 2) {
      return 'Recipient name must be at least 2 characters.';
    }
    if (!recipientPhone.trim() || recipientPhone.trim().length < 7) {
      return 'Please enter a valid recipient phone number.';
    }
    if (!addressLine1.trim() || addressLine1.trim().length < 5) {
      return 'Address line 1 must be at least 5 characters (House / Flat No., Building).';
    }
    if (!city.trim() || city.trim().length < 2) {
      return 'Please enter a valid city name.';
    }
    if (!stateName.trim() || stateName.trim().length < 2) {
      return 'Please enter a valid state name.';
    }
    if (!postalCode.trim() || !PIN_CODE_REGEX.test(postalCode.trim())) {
      return 'Please enter a valid 6-digit Indian PIN code (e.g. 560001).';
    }
    return null;
  };

  const handleSubmit = async () => {
    setValidationError(null);
    const err = validate();
    if (err) {
      console.log(`[ADDRESS FORM] validation failed: ${err}`);
      setValidationError(err);
      return;
    }

    const coverage = await getCoverage();
    if (!isServiceable(coverage, postalCode)) {
      setValidationError(coverage?.notServiceableMessage ?? FALLBACK_NOT_SERVICEABLE);
      return;
    }

    const payload = {
      label: label.trim() || 'Home',
      recipientName: recipientName.trim(),
      recipientPhone: recipientPhone.trim(),
      addressLine1: addressLine1.trim(),
      addressLine2: addressLine2.trim() || undefined,
      landmark: landmark.trim() || undefined,
      city: city.trim(),
      state: stateName.trim(),
      postalCode: postalCode.trim(),
      latitude: pin ? pin.lat : null,
      longitude: pin ? pin.lon : null,
      isDefault,
    };
    console.log(`[ADDRESS FORM] submitting`, payload);
    await onSubmit(payload);
  };

  const displayError = validationError || serverError;

  return (
    <View style={[styles.container, style]} testID={testID}>
      {displayError ? (
        <HBAlert
          type="error"
          message={displayError}
          style={styles.alert}
          testID={`${testID}-alert`}
        />
      ) : null}

      <AddressSearch
        onSelect={(p) => applyPlace(p)}
      />

      {geoapifyEnabled ? (
        <View style={{ marginBottom: 12 }}>
          {pin && staticMapUrl(pin.lat, pin.lon, 640, 240) ? (
            <Image source={{ uri: staticMapUrl(pin.lat, pin.lon, 640, 240) as string }} style={{ height: 120, borderRadius: 8, marginBottom: 8 }} />
          ) : null}
          <HBButton
            title={pin ? 'Change location on map' : 'Pick location on map'}
            variant="outline"
            size="md"
            onPress={() => setMapOpen(true)}
            testID="address-pick-on-map"
          />
          {pin ? <Text style={{ fontSize: 12, color: colors.text.secondary, marginTop: 4 }}>Map pin saved with this address.</Text> : null}
        </View>
      ) : null}
      {mapOpen ? (
        <MapPicker
          initial={pin}
          onClose={() => setMapOpen(false)}
          onConfirm={(p) => {
            applyPlace(p);
            setMapOpen(false);
          }}
        />
      ) : null}

      {/* Label selector presets */}
      <View style={styles.labelSection}>
        <Text style={styles.fieldLabel}>Address Label</Text>
        <View style={styles.presetRow}>
          {['Home', 'Work', 'Other'].map((preset) => {
            const isSelected = label === preset;
            return (
              <TouchableOpacity
                key={preset}
                onPress={() => setLabel(preset)}
                style={[styles.presetChip, isSelected && styles.presetChipSelected]}
                activeOpacity={0.7}
                testID={`address-label-chip-${preset.toLowerCase()}`}
              >
                <Text
                  style={[
                    styles.presetChipText,
                    isSelected && styles.presetChipTextSelected,
                  ]}
                >
                  {preset === 'Home' ? 'Home' : preset === 'Work' ? 'Work' : 'Other'}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      <HBTextInput
        label="Recipient Name *"
        value={recipientName}
        onChangeText={setRecipientName}
        placeholder="Full name of contact person"
        ref={recipientNameRef}
        returnKeyType="next"
        onSubmitEditing={() => recipientPhoneRef.current?.focus()}
        testID="address-input-name"
      />

      <HBTextInput
        label="Recipient Phone *"
        value={recipientPhone}
        onChangeText={setRecipientPhone}
        placeholder="e.g. +91 9876543210"
        keyboardType="phone-pad"
        ref={recipientPhoneRef}
        returnKeyType="next"
        onSubmitEditing={() => addressLine1Ref.current?.focus()}
        testID="address-input-phone"
      />

      <HBTextInput
        label="House / Flat No., Building *"
        value={addressLine1}
        onChangeText={setAddressLine1}
        placeholder="Flat 402, Sunshine Apartments"
        ref={addressLine1Ref}
        returnKeyType="next"
        onSubmitEditing={() => addressLine2Ref.current?.focus()}
        testID="address-input-line1"
      />

      <HBTextInput
        label="Street / Area / Locality (Optional)"
        value={addressLine2}
        onChangeText={setAddressLine2}
        placeholder="12th Main, Indiranagar"
        ref={addressLine2Ref}
        returnKeyType="next"
        onSubmitEditing={() => landmarkRef.current?.focus()}
        testID="address-input-line2"
      />

      <HBTextInput
        label="Landmark (Optional)"
        value={landmark}
        onChangeText={setLandmark}
        placeholder="Near Metro Station / Water Tank"
        ref={landmarkRef}
        returnKeyType="next"
        onSubmitEditing={() => cityRef.current?.focus()}
        testID="address-input-landmark"
      />

      <View style={styles.twoColumnRow}>
        <View style={styles.column}>
          <HBTextInput
            label="City *"
            value={city}
            onChangeText={setCity}
            placeholder="Bengaluru"
            ref={cityRef}
            returnKeyType="next"
            onSubmitEditing={() => stateRef.current?.focus()}
            testID="address-input-city"
          />
        </View>
        <View style={styles.column}>
          <HBTextInput
            label="State *"
            value={stateName}
            onChangeText={setStateName}
            placeholder="Karnataka"
            ref={stateRef}
            returnKeyType="next"
            onSubmitEditing={() => postalCodeRef.current?.focus()}
            testID="address-input-state"
          />
        </View>
      </View>

      <HBTextInput
        label="PIN Code (6 digits) *"
        value={postalCode}
        onChangeText={setPostalCode}
        placeholder="560001"
        keyboardType="number-pad"
        maxLength={6}
        ref={postalCodeRef}
        returnKeyType="done"
        testID="address-input-postal"
      />

      {/* Set as default checkbox / switch */}
      <TouchableOpacity
        onPress={() => setIsDefault((prev) => !prev)}
        activeOpacity={0.7}
        style={styles.defaultCheckboxRow}
        testID="address-default-toggle"
      >
        <View
          style={[styles.checkboxBox, isDefault && styles.checkboxBoxChecked]}
          testID="address-checkbox"
        >
          {isDefault ? <Text style={styles.checkmark}>✓</Text> : null}
        </View>
        <Text style={styles.checkboxLabel}>Set as default service address</Text>
      </TouchableOpacity>

      <View style={styles.buttonRow}>
        {onCancel ? (
          <HBButton
            title="Cancel"
            variant="outline"
            size="lg"
            onPress={onCancel}
            style={styles.cancelBtn}
            disabled={isLoading}
            testID="address-form-cancel-button"
          />
        ) : null}
        <HBButton
          title={submitButtonText}
          variant="primary"
          size="lg"
          onPress={handleSubmit}
          loading={isLoading}
          style={styles.submitBtn}
          testID="address-save-button"
        />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
  },
  alert: {
    marginBottom: 12,
  },
  labelSection: {
    marginBottom: 12,
  },
  fieldLabel: {
    fontFamily: typography.fonts.heading,
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.semibold,
    color: colors.text.secondary,
    marginBottom: 6,
  },
  presetRow: {
    flexDirection: 'row',
    gap: 8,
  },
  presetChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
  },
  presetChipSelected: {
    backgroundColor: colors.primary[50],
    borderColor: colors.primary.DEFAULT,
  },
  presetChipText: {
    fontFamily: typography.fonts.body,
    fontSize: typography.sizes.xs,
    color: colors.text.secondary,
  },
  presetChipTextSelected: {
    fontWeight: typography.weights.bold,
    color: colors.primary.DEFAULT,
  },
  twoColumnRow: {
    flexDirection: 'row',
    gap: 12,
  },
  column: {
    flex: 1,
  },
  defaultCheckboxRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 12,
    gap: 10,
  },
  checkboxBox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.white,
  },
  checkboxBoxChecked: {
    backgroundColor: colors.primary.DEFAULT,
    borderColor: colors.primary.DEFAULT,
  },
  checkmark: {
    color: colors.white,
    fontSize: 14,
    fontWeight: 'bold',
  },
  checkboxLabel: {
    fontFamily: typography.fonts.body,
    fontSize: typography.sizes.sm,
    color: colors.text.primary,
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 8,
  },
  cancelBtn: {
    flex: 1,
  },
  submitBtn: {
    flex: 2,
  },
});
