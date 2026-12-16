/**
 * Vendor Products — list + add/edit/delete.
 * GET/POST/PUT/DELETE /vendor/products (image via base64 → backend uploads
 * to Supabase storage and stores the URL).
 */

import { useAuth } from '@/contexts/auth-context';
import { vendorApi, VendorProduct } from '@/src/api/vendorApi';
import { useCategories } from '@/src/api';
import {
  BorderRadius,
  Colors,
  FontFamily,
  FontSize,
  Shadow,
  Spacing,
} from '@/src/theme';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  KeyboardAvoidingView,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';


const emptyForm = {
  name: '',
  description: '',
  price: '',
  category: '',
  stock: '',
  status: 'active' as 'active' | 'draft',
  imageUri: '',
  imageBase64: '',
  imageName: '',
};

export default function VendorProductsScreen() {
  const { data: categories } = useCategories();

  const [products, setProducts] = useState<VendorProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ ...emptyForm });

  const load = async () => {
    try {
      setProducts(await vendorApi.products());
    } catch (e: any) {
      Alert.alert('Error', e?.message || 'Failed to load products');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openAdd = () => {
    setEditingId(null);
    setForm({ ...emptyForm, category: categories?.[0]?.name ?? '' });
    setModalVisible(true);
  };

  const openEdit = (p: VendorProduct) => {
    setEditingId(p.id);
    setForm({
      name: p.name,
      description: p.description ?? '',
      price: String(p.price),
      category: p.category,
      stock: String(p.stock ?? 0),
      status: p.status === 'draft' ? 'draft' : 'active',
      imageUri: p.images?.[0] ?? '',
      imageBase64: '',
      imageName: '',
    });
    setModalVisible(true);
  };

  const pickImage = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.7,
      base64: true,
      allowsEditing: true,
    });
    if (!res.canceled && res.assets[0]) {
      const a = res.assets[0];
      setForm((f) => ({
        ...f,
        imageUri: a.uri,
        imageBase64: a.base64 ?? '',
        imageName: a.fileName ?? 'photo.jpg',
      }));
    }
  };

  const handleSave = async () => {
    if (!form.name.trim() || !form.price || !form.category) {
      Alert.alert('Validation', 'Name, price and category are required.');
      return;
    }
    setSaving(true);
    try {
      const payload: any = {
        name: form.name.trim(),
        description: form.description.trim(),
        price: Number.parseFloat(form.price),
        category: form.category,
        stock: Number.parseInt(form.stock || '0', 10) || 0,
        status: form.status,
        images: form.imageBase64 ? [] : form.imageUri ? [form.imageUri] : [],
      };
      if (form.imageBase64) {
        payload.primaryImage = form.imageBase64;
        payload.primaryImageName = form.imageName || 'photo.jpg';
      }
      if (editingId) {
        await vendorApi.updateProduct(editingId, payload);
      } else {
        await vendorApi.createProduct(payload);
      }
      setModalVisible(false);
      await load();
    } catch (e: any) {
      Alert.alert('Error', e?.message || 'Failed to save product');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (p: VendorProduct) => {
    Alert.alert('Delete Product', `Delete "${p.name}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await vendorApi.deleteProduct(p.id);
            await load();
          } catch (e: any) {
            Alert.alert('Error', e?.message || 'Failed to delete');
          }
        },
      },
    ]);
  };

  const toggleStatus = async (p: VendorProduct) => {
    try {
      await vendorApi.updateProduct(p.id, {
        status: p.status === 'active' ? 'draft' : 'active',
      });
      await load();
    } catch (e: any) {
      Alert.alert('Error', e?.message || 'Failed to update status');
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color={Colors.text.primary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>My Products</Text>
        <TouchableOpacity style={styles.addBtn} onPress={openAdd}>
          <Ionicons name="add" size={22} color={Colors.white} />
        </TouchableOpacity>
      </View>

      {loading ? (
        <ActivityIndicator style={styles.loader} size="large" color={Colors.primary} />
      ) : (
        <FlatList
          data={products}
          keyExtractor={(p) => p.id}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => (
            <View style={styles.card}>
              {item.images?.[0] ? (
                <Image source={{ uri: item.images[0] }} style={styles.thumb} />
              ) : (
                <View style={[styles.thumb, styles.thumbPlaceholder]}>
                  <Ionicons name="image-outline" size={22} color={Colors.gray[300]} />
                </View>
              )}
              <View style={styles.cardInfo}>
                <Text style={styles.cardName} numberOfLines={2}>
                  {item.name}
                </Text>
                <Text style={styles.cardPrice}>${Number(item.price).toFixed(2)}</Text>
                <Text style={styles.cardMeta}>
                  {item.category} · Stock: {item.stock ?? 0}
                </Text>
              </View>
              <View style={styles.cardActions}>
                <TouchableOpacity
                  style={[styles.iconBtn, styles.iconBtnPrimary]}
                  onPress={() => toggleStatus(item)}
                >
                  <Text style={styles.iconBtnText}>
                    {item.status === 'active' ? 'Live' : 'Draft'}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.iconBtn} onPress={() => openEdit(item)}>
                  <Ionicons name="pencil" size={18} color={Colors.primary} />
                </TouchableOpacity>
                <TouchableOpacity style={styles.iconBtn} onPress={() => handleDelete(item)}>
                  <Ionicons name="trash-outline" size={18} color={Colors.error} />
                </TouchableOpacity>
              </View>
            </View>
          )}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Ionicons name="cube-outline" size={48} color={Colors.gray[300]} />
              <Text style={styles.emptyText}>No products yet. Tap + to add one.</Text>
            </View>
          }
        />
      )}

      {/* Add/Edit Modal */}
      <Modal visible={modalVisible} animationType="slide" presentationStyle="pageSheet">
        <SafeAreaView style={styles.modalContainer}>
          <KeyboardAvoidingView
            style={{ flex: 1 }}
            behavior={undefined}
          >
            <View style={styles.modalHeader}>
              <TouchableOpacity onPress={() => setModalVisible(false)}>
                <Ionicons name="close" size={24} color={Colors.text.primary} />
              </TouchableOpacity>
              <Text style={styles.modalTitle}>
                {editingId ? 'Edit Product' : 'New Product'}
              </Text>
              <View style={{ width: 24 }} />
            </View>
            <ScrollView contentContainerStyle={styles.modalScroll}>
              {/* Image */}
              <TouchableOpacity style={styles.imagePicker} onPress={pickImage}>
                {form.imageUri ? (
                  <Image source={{ uri: form.imageUri }} style={styles.imagePreview} />
                ) : (
                  <View style={[styles.imagePreview, styles.imagePlaceholder]}>
                    <Ionicons name="camera-outline" size={28} color={Colors.gray[400]} />
                    <Text style={styles.imageHint}>Add photo</Text>
                  </View>
                )}
              </TouchableOpacity>

              <Text style={styles.fieldLabel}>Name *</Text>
              <TextInput
                style={styles.input}
                value={form.name}
                onChangeText={(v) => setForm((f) => ({ ...f, name: v }))}
                placeholder="Product name"
                placeholderTextColor={Colors.text.tertiary}
              />

              <Text style={styles.fieldLabel}>Description *</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                value={form.description}
                onChangeText={(v) => setForm((f) => ({ ...f, description: v }))}
                placeholder="Describe the product"
                placeholderTextColor={Colors.text.tertiary}
                multiline
              />

              <View style={styles.row2}>
                <View style={styles.half}>
                  <Text style={styles.fieldLabel}>Price ($) *</Text>
                  <TextInput
                    style={styles.input}
                    value={form.price}
                    onChangeText={(v) => setForm((f) => ({ ...f, price: v }))}
                    keyboardType="decimal-pad"
                    placeholder="0.00"
                    placeholderTextColor={Colors.text.tertiary}
                  />
                </View>
                <View style={styles.half}>
                  <Text style={styles.fieldLabel}>Stock</Text>
                  <TextInput
                    style={styles.input}
                    value={form.stock}
                    onChangeText={(v) => setForm((f) => ({ ...f, stock: v }))}
                    keyboardType="number-pad"
                    placeholder="0"
                    placeholderTextColor={Colors.text.tertiary}
                  />
                </View>
              </View>

              <Text style={styles.fieldLabel}>Category *</Text>
              <View style={styles.chipsWrap}>
                {(categories ?? []).map((c) => (
                  <TouchableOpacity
                    key={c.id}
                    style={[styles.chip, form.category === c.name && styles.chipActive]}
                    onPress={() => setForm((f) => ({ ...f, category: c.name }))}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        form.category === c.name && styles.chipTextActive,
                      ]}
                      numberOfLines={1}
                    >
                      {c.name}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <TouchableOpacity
                style={[styles.saveBtn, saving && styles.saveDisabled]}
                onPress={handleSave}
                disabled={saving}
              >
                {saving ? (
                  <ActivityIndicator color={Colors.white} />
                ) : (
                  <Text style={styles.saveText}>
                    {editingId ? 'Save Changes' : 'Create Product'}
                  </Text>
                )}
              </TouchableOpacity>
            </ScrollView>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}



const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background.secondary,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    backgroundColor: Colors.white,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border.light,
  },
  backBtn: {
    padding: Spacing.xs,
  },
  headerTitle: {
    fontSize: FontSize.lg,
    fontFamily: FontFamily.semibold,
    color: Colors.text.primary,
  },
  addBtn: {
    backgroundColor: Colors.primary,
    width: 36,
    height: 36,
    borderRadius: BorderRadius.full,
    alignItems: 'center',
    justifyContent: 'center',
    ...Shadow.primary,
  },
  loader: {
    marginTop: Spacing['3xl'],
  },
  list: {
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  card: {
    backgroundColor: Colors.white,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    ...Shadow.sm,
  },
  thumb: {
    width: 56,
    height: 56,
    borderRadius: BorderRadius.md,
  },
  thumbPlaceholder: {
    backgroundColor: Colors.gray[100],
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardInfo: {
    flex: 1,
    marginHorizontal: Spacing.md,
  },
  cardName: {
    fontSize: FontSize.sm,
    fontFamily: FontFamily.semibold,
    color: Colors.text.primary,
  },
  cardPrice: {
    fontSize: FontSize.sm,
    fontFamily: FontFamily.bold,
    color: Colors.primary,
    marginTop: 2,
  },
  cardMeta: {
    fontSize: FontSize.xs,
    fontFamily: FontFamily.normal,
    color: Colors.text.secondary,
    marginTop: 2,
  },
  cardActions: {
    alignItems: 'flex-end',
    gap: Spacing.xs,
  },
  iconBtn: {
    padding: 4,
  },
  iconBtnPrimary: {
    backgroundColor: Colors.primaryFaded,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
    borderRadius: BorderRadius.full,
    marginBottom: 2,
  },
  iconBtnText: {
    fontSize: FontSize.xs,
    fontFamily: FontFamily.semibold,
    color: Colors.primary,
  },
  empty: {
    alignItems: 'center',
    paddingTop: Spacing['4xl'],
    gap: Spacing.md,
  },
  emptyText: {
    fontSize: FontSize.md,
    fontFamily: FontFamily.normal,
    color: Colors.text.secondary,
  },
  modalContainer: {
    flex: 1,
    backgroundColor: Colors.white,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border.light,
  },
  modalTitle: {
    fontSize: FontSize.lg,
    fontFamily: FontFamily.semibold,
    color: Colors.text.primary,
  },
  modalScroll: {
    padding: Spacing.lg,
    paddingBottom: Spacing['3xl'],
  },
  imagePicker: {
    alignSelf: 'center',
    marginBottom: Spacing.lg,
  },
  imagePreview: {
    width: 140,
    height: 140,
    borderRadius: BorderRadius.lg,
  },
  imagePlaceholder: {
    backgroundColor: Colors.gray[100],
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: Colors.border.medium,
    borderStyle: 'dashed',
    gap: Spacing.xs,
  },
  imageHint: {
    fontSize: FontSize.xs,
    fontFamily: FontFamily.medium,
    color: Colors.text.secondary,
  },
  fieldLabel: {
    fontSize: FontSize.sm,
    fontFamily: FontFamily.semibold,
    color: Colors.text.primary,
    marginBottom: Spacing.xs,
    marginTop: Spacing.md,
  },
  input: {
    backgroundColor: Colors.gray[50],
    borderWidth: 1,
    borderColor: Colors.border.light,
    borderRadius: BorderRadius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    fontSize: FontSize.md,
    fontFamily: FontFamily.normal,
    color: Colors.text.primary,
  },
  textArea: {
    minHeight: 90,
    textAlignVertical: 'top',
  },
  row2: {
    flexDirection: 'row',
    gap: Spacing.md,
  },
  half: {
    flex: 1,
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  chip: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.full,
    borderWidth: 1,
    borderColor: Colors.border.medium,
    backgroundColor: Colors.white,
  },
  chipActive: {
    borderColor: Colors.primary,
    backgroundColor: Colors.primaryFaded,
  },
  chipText: {
    fontSize: FontSize.xs,
    fontFamily: FontFamily.medium,
    color: Colors.text.secondary,
  },
  chipTextActive: {
    color: Colors.primary,
    fontFamily: FontFamily.semibold,
  },
  saveBtn: {
    backgroundColor: Colors.primary,
    borderRadius: BorderRadius.md,
    paddingVertical: Spacing.lg,
    alignItems: 'center',
    marginTop: Spacing.xl,
    ...Shadow.primary,
  },
  saveDisabled: {
    opacity: 0.6,
  },
  saveText: {
    color: Colors.white,
    fontSize: FontSize.lg,
    fontFamily: FontFamily.semibold,
  },
});
