/**
 * Vendor Orders — list orders containing this vendor's products and update
 * their fulfilment status.
 * GET /vendor/orders · PUT /vendor/orders/:orderId/status
 * Allowed statuses: pending, confirmed, processing, shipped,
 * out_for_delivery, delivered
 */

import { vendorApi, VendorOrder } from '@/src/api/vendorApi';
import {
  BorderRadius,
  Colors,
  FontFamily,
  FontSize,
  Shadow,
  Spacing,
} from '@/src/theme';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  Alert,
  FlatList,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

const STATUS_FLOW = [
  'pending',
  'confirmed',
  'processing',
  'shipped',
  'out_for_delivery',
  'delivered',
];

const STATUS_COLORS: Record<string, string> = {
  pending: Colors.warning,
  confirmed: Colors.info,
  processing: Colors.info,
  shipped: Colors.primary,
  out_for_delivery: Colors.primary,
  delivered: Colors.success,
  cancelled: Colors.error,
};

export default function VendorOrdersScreen() {
  const [orders, setOrders] = useState<VendorOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const load = async () => {
    try {
      setOrders(await vendorApi.orders());
    } catch (e: any) {
      Alert.alert('Error', e?.message || 'Failed to load orders');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleStatus = async (order: VendorOrder, status: string) => {
    setUpdatingId(order.id);
    try {
      await vendorApi.updateOrderStatus(order.id, status);
      setOrders((list) =>
        list.map((x) => (x.id === order.id ? { ...x, status } : x)),
      );
    } catch (e: any) {
      Alert.alert('Error', e?.message || 'Failed to update status');
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color={Colors.text.primary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Orders</Text>
        <View style={{ width: 24 }} />
      </View>

      <FlatList
        data={orders}
        keyExtractor={(o) => o.id}
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load().finally(() => setRefreshing(false)); }} />
        }
        renderItem={({ item: o }) => (
          <View style={styles.card}>
            <View style={styles.cardTop}>
              <View style={{ flex: 1 }}>
                <Text style={styles.orderId}>
                  {o.id.slice(0, 8)} · ${Number(o.total_amount).toFixed(2)}
                </Text>
                <Text style={styles.orderDate}>
                  {new Date(o.created_at).toLocaleString()}
                </Text>
              </View>
              <View
                style={[
                  styles.statusChip,
                  { backgroundColor: (STATUS_COLORS[o.status] ?? Colors.gray[500]) + '20' },
                ]}
              >
                <Text
                  style={[
                    styles.statusText,
                    { color: STATUS_COLORS[o.status] ?? Colors.gray[500] },
                  ]}
                >
                  {o.status}
                </Text>
              </View>
            </View>

            {/* Status flow buttons — next sensible statuses */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View style={styles.statusRow}>
                {STATUS_FLOW.filter((s) => s !== o.status).map((s) => (
                  <TouchableOpacity
                    key={s}
                    style={[
                      styles.statusBtn,
                      updatingId === o.id && styles.statusBtnDisabled,
                    ]}
                    onPress={() => handleStatus(o, s)}
                    disabled={updatingId === o.id}
                  >
                    <Text style={styles.statusBtnText}>{s.replace(/_/g, ' ')}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </ScrollView>
          </View>
        )}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Ionicons name="receipt-outline" size={48} color={Colors.gray[300]} />
            <Text style={styles.emptyText}>No orders yet.</Text>
          </View>
        }
      />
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
  list: {
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  card: {
    backgroundColor: Colors.white,
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
    ...Shadow.sm,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: Spacing.md,
  },
  orderId: {
    fontSize: FontSize.sm,
    fontFamily: FontFamily.semibold,
    color: Colors.text.primary,
  },
  orderDate: {
    fontSize: FontSize.xs,
    fontFamily: FontFamily.normal,
    color: Colors.text.secondary,
    marginTop: 2,
  },
  statusChip: {
    alignSelf: 'flex-start',
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
    borderRadius: BorderRadius.full,
  },
  statusText: {
    fontSize: FontSize.xs,
    fontFamily: FontFamily.semibold,
  },
  statusRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  statusBtn: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.primaryFaded,
    borderWidth: 1,
    borderColor: Colors.primary + '40',
  },
  statusBtnDisabled: {
    opacity: 0.5,
  },
  statusBtnText: {
    fontSize: FontSize.xs,
    fontFamily: FontFamily.medium,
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
});
