import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, type ViewStyle } from 'react-native';
import { colors } from '../theme/colors';
import { typography } from '../theme/typography';
import type { CustomerAddress } from '../types/customer.types';
import { Glyph } from './Glyph';

export interface AddressCardProps {
  address: CustomerAddress;
  isSelected?: boolean;
  selectable?: boolean;
  onSelect?: (address: CustomerAddress) => void;
  onEdit?: (address: CustomerAddress) => void;
  onDelete?: (address: CustomerAddress) => void;
  onSetDefault?: (address: CustomerAddress) => void;
  isSettingDefault?: boolean;
  isDeleting?: boolean;
  style?: ViewStyle;
  testID?: string;
}

export const AddressCard: React.FC<AddressCardProps> = ({
  address,
  isSelected = false,
  selectable = false,
  onSelect,
  onEdit,
  onDelete,
  onSetDefault,
  isSettingDefault = false,
  isDeleting = false,
  style,
  testID = `address-card-${address.id}`,
}) => {
  const handleCardPress = () => {
    if (selectable && onSelect) {
      onSelect(address);
    }
  };

  const getLabelIcon = (label: string) => {
    const l = label.toLowerCase();
    if (l.includes('home')) return '🏠';
    if (l.includes('work') || l.includes('office')) return '🏢';
    return '📍';
  };

  return (
    <TouchableOpacity
      activeOpacity={selectable ? 0.7 : 1}
      onPress={selectable ? handleCardPress : undefined}
      style={[
        styles.card,
        address.isDefault && styles.cardDefault,
        isSelected && styles.cardSelected,
        style,
      ]}
      testID={testID}
      accessibilityRole={selectable ? 'button' : 'none'}
      accessibilityLabel={`Address ${address.label}: ${address.addressLine1}, ${address.city}`}
    >
      {/* Header Row: Label, Icon, and Default Badge */}
      <View style={styles.headerRow}>
        <View style={styles.labelGroup}>
          <Glyph style={styles.labelIcon}>{getLabelIcon(address.label)}</Glyph>
          <Text style={styles.label}>{address.label}</Text>
          {address.isDefault ? (
            <View style={styles.defaultBadge} testID={`${testID}-default-badge`}>
              <Text style={styles.defaultBadgeText}>DEFAULT</Text>
            </View>
          ) : null}
        </View>

        {selectable ? (
          <View
            style={[styles.radioCircle, isSelected && styles.radioCircleSelected]}
            testID={`${testID}-radio`}
          >
            {isSelected ? <View style={styles.radioInner} /> : null}
          </View>
        ) : null}
      </View>

      {/* Recipient Contact Info */}
      <View style={styles.recipientRow}>
        <Text style={styles.recipientName} testID={`${testID}-recipient-name`}>
          {address.recipientName}
        </Text>
        <Text style={styles.recipientPhone} testID={`${testID}-recipient-phone`}>
          • {address.recipientPhone}
        </Text>
      </View>

      {/* Street & House Details */}
      <Text style={styles.addressLine} testID={`${testID}-address-lines`}>
        {address.addressLine1}
        {address.addressLine2 ? `, ${address.addressLine2}` : ''}
      </Text>

      {/* Landmark */}
      {address.landmark ? (
        <Text style={styles.landmarkText} testID={`${testID}-landmark`}>
          Landmark: {address.landmark}
        </Text>
      ) : null}

      {/* City, State, Postal Code */}
      <Text style={styles.cityStatePin} testID={`${testID}-location`}>
        {address.city}, {address.state} - {address.postalCode}
      </Text>

      {/* Actions Row */}
      {(!selectable || onEdit || onDelete || (!address.isDefault && onSetDefault)) && (
        <View style={styles.actionsRow}>
          <View style={styles.leftActions}>
            {!address.isDefault && onSetDefault ? (
              <TouchableOpacity
                onPress={() => onSetDefault(address)}
                disabled={isSettingDefault}
                style={styles.actionBtn}
                activeOpacity={0.7}
                testID={`set-default-address-${address.id}`}
              >
                <Text style={styles.setDefaultText}>
                  {isSettingDefault ? 'Setting...' : 'Set as Default'}
                </Text>
              </TouchableOpacity>
            ) : null}
          </View>

          <View style={styles.rightActions}>
            {onEdit ? (
              <TouchableOpacity
                onPress={() => onEdit(address)}
                style={styles.actionBtn}
                activeOpacity={0.7}
                testID={`edit-address-${address.id}`}
              >
                <Text style={styles.editText}>Edit</Text>
              </TouchableOpacity>
            ) : null}

            {onDelete ? (
              <TouchableOpacity
                onPress={() => onDelete(address)}
                disabled={isDeleting}
                style={[styles.actionBtn, styles.deleteBtn]}
                activeOpacity={0.7}
                testID={`delete-address-${address.id}`}
              >
                <Text style={styles.deleteText}>
                  {isDeleting ? 'Deleting...' : 'Delete'}
                </Text>
              </TouchableOpacity>
            ) : null}
          </View>
        </View>
      )}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.white,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    marginBottom: 12,
  },
  cardDefault: {
    borderColor: colors.primary.DEFAULT,
    borderWidth: 1.5,
  },
  cardSelected: {
    borderColor: colors.primary.DEFAULT,
    backgroundColor: colors.primary[50],
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  labelGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  labelIcon: {
    fontSize: 16,
  },
  label: {
    fontFamily: typography.fonts.heading,
    fontSize: typography.sizes.sm,
    fontWeight: typography.weights.bold,
    color: colors.text.primary,
  },
  defaultBadge: {
    backgroundColor: colors.primary[50],
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: colors.primary.DEFAULT,
  },
  defaultBadgeText: {
    fontFamily: typography.fonts.body,
    fontSize: 10,
    fontWeight: typography.weights.bold,
    color: colors.primary.DEFAULT,
  },
  radioCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioCircleSelected: {
    borderColor: colors.primary.DEFAULT,
  },
  radioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.primary.DEFAULT,
  },
  recipientRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  recipientName: {
    fontFamily: typography.fonts.heading,
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.bold,
    color: colors.text.primary,
  },
  recipientPhone: {
    fontFamily: typography.fonts.body,
    fontSize: typography.sizes.xs,
    color: colors.text.secondary,
    marginLeft: 4,
  },
  addressLine: {
    fontFamily: typography.fonts.body,
    fontSize: typography.sizes.sm,
    color: colors.text.secondary,
    lineHeight: 20,
    marginTop: 2,
  },
  landmarkText: {
    fontFamily: typography.fonts.body,
    fontSize: typography.sizes.xs,
    color: colors.text.muted,
    marginTop: 2,
  },
  cityStatePin: {
    fontFamily: typography.fonts.body,
    fontSize: typography.sizes.xs,
    color: colors.text.secondary,
    marginTop: 4,
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  leftActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  rightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  actionBtn: {
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
  setDefaultText: {
    fontFamily: typography.fonts.body,
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.semibold,
    color: colors.primary.DEFAULT,
  },
  editText: {
    fontFamily: typography.fonts.body,
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.semibold,
    color: colors.primary.DEFAULT,
  },
  deleteBtn: {
    marginLeft: 4,
  },
  deleteText: {
    fontFamily: typography.fonts.body,
    fontSize: typography.sizes.xs,
    fontWeight: typography.weights.semibold,
    color: colors.status.error,
  },
});
