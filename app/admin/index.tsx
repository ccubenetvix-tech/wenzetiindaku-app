/**
 * Admin Console
 * Segments: Overview (platform stats) · Vendors (approve/reject) · Orders (status)
 * Data: /admin/dashboard, /admin/vendors, /admin/orders (+ status updates)
 */

import { adminApi, AdminOrder, AdminVendor } from '@/src/api/adminApi';
import { useAuth } from '@/contexts/auth-context';
import {
  BorderRadius,
  Colors,
  FontFamily,
  FontSize,
  Shadow,
  Spacing,
} from '@/src/theme';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

type Segment = 'overview' | 'vendors' | 'orders';

const ORDER_STATUSES = [
  'pending',
  'confirmed',
  'processing',
  'shipped',
  'out_for_delivery',
  'delivered',
  'completed',
  'cancelled',
];

const STATUS_COLORS: Record<string, string> = {
  pending: Colors.warning,
  confirmed: Colors.info,
  processing: Colors.info,
  shipped: Colors.primary,
  out_for_delivery: Colors.primary,
  delivered: Colors.success,
  completed: Colors.success,
  cancelled: Colors.error,
  payment_pending: Colors.warning,
  on_hold: Colors.warning,
};

export default function AdminConsoleScreen() {
  const router = useRouter();
  const { user, signOut } = useAuth();

  const [segment, setSegment] = useState<Segment>('overview');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [stats, setStats] = useState<any>(null);
  const [vendors, setVendors] = useState<AdminVendor[]>([]);
  const [orders, setOrders] = useState<AdminOrder[]>([]);

  const load = async () => {
    try {
      const [dash, v, o] = await Promise.all([
        adminApi.dashboard(),
        adminApi.vendors(),
        adminApi.orders(),
      ]);
      setStats(dash);
      setVendors(v);
      setOrders(o);
    } catch (e: any) {
      Alert.alert('Error', e?.message || 'Failed to load admin data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const handleApprove = (v: AdminVendor) => {
    Alert.alert('Approve Vendor', `Approve "${v.business_name}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Approve',
        onPress: async () => {
          try {
            await adminApi.approveVendor(v.id);
            await load();
          } catch (e: any) {
            Alert.alert('Error', e?.message || 'Failed to approve');
          }
        },
      },
    ]);
  };

  const handleReject = (v: AdminVendor) => {
    Alert.alert('Reject Vendor', `Reject "${v.business_name}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Reject',
        style: 'destructive',
        onPress: async () => {
          try {
            await adminApi.rejectVendor(v.id);
            await load();
          } catch (e: any) {
            Alert.alert('Error', e?.message || 'Failed to reject');
          }
        },
      },
    ]);
  };

  const changeOrderStatus = (o: AdminOrder, status: string) => {
    adminApi
      .updateOrderStatus(o.id, status)
      .then(() => setOrders((list) => list.map((x) => (x.id === o.id ? { ...x, status } : x))))
      .catch((e: any) => Alert.alert('Error', e?.message || 'Failed to update status'));
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle}>Admin Console</Text>
          <Text style={styles.headerSub}>{user?.email ?? ''}</Text>
        </View>
        <TouchableOpacity
          style={styles.signOutBtn}
          onPress={() => {
            signOut();
            router.replace('/login');
          }}
        >
          <Ionicons name="log-out-outline" size={22} color={Colors.white} />
        </TouchableOpacity>
      </View>

      {/* Segments */}
      <View style={styles.segmentRow}>
        {(['overview', 'vendors', 'orders'] as const).map((seg) => (
          <TouchableOpacity
            key={seg}
            style={[styles.segment, segment === seg && styles.segmentActive]}
            onPress={() => setSegment(seg)}
          >
            <Text
              style={[
                styles.segmentText,
                segment === seg && styles.segmentTextActive,
              ]}
            >
              {seg === 'overview' ? 'Overview' : seg === 'vendors' ? 'Vendors' : 'Orders'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        {loading ? (
          <ActivityIndicator style={styles.loader} size="large" color={Colors.primary} />
        ) : segment === 'overview' ? (
          <>
            <View style={styles.statsGrid}>
              {[
                { label: 'Vendors', value: stats?.totalVendors ?? 0 },
                { label: 'Customers', value: stats?.totalCustomers ?? 0 },
                { label: 'Products', value: stats?.totalProducts ?? 0 },
                { label: 'Orders', value: stats?.totalOrders ?? 0 },
                { label: 'Sales ($)', value: stats?.totalSales ?? 0 },
                { label: 'Pending Vendors', value: stats?.pendingVendors ?? 0 },
              ].map((s) => (
                <View key={s.label} style={styles.statCard}>
                  <Text style={styles.statValue}>{String(s.value)}</Text>
                  <Text style={styles.statLabel}>{s.label}</Text>
                </View>
              ))}
            </View>
          </>
        ) : segment === 'vendors' ? (
          <>
            {vendors.map((v) => (
              <View key={v.id} style={styles.card}>
                <View style={styles.cardBody}>
                  <Text style={styles.cardTitle} numberOfLines={1}>
                    {v.business_name}
                  </Text>
                  <Text style={styles.cardSub} numberOfLines={1}>
                    {v.business_email}
                  </Text>
                  <View
                    style={[
                      styles.statusChip,
                      { backgroundColor: (v.approved ? Colors.success : Colors.warning) + '20' },
                    ]}
                  >
                    <Text
                      style={[
                        styles.statusText,
                        { color: v.approved ? Colors.success : Colors.warning },
                      ]}
                    >
                      {v.approved ? 'Approved' : 'Pending'}
                    </Text>
                  </View>
                </View>
                {!v.approved && (
                  <View style={styles.actionRow}>
                    <TouchableOpacity
                      style={[styles.actionBtn, { backgroundColor: Colors.success + '18' }]}
                      onPress={() => handleApprove(v)}
                    >
                      <Text style={[styles.actionText, { color: Colors.success }]}>Approve</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.actionBtn, { backgroundColor: Colors.error + '18' }]}
                      onPress={() => handleReject(v)}
                    >
                      <Text style={[styles.actionText, { color: Colors.error }]}>Reject</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            ))}
            {vendors.length === 0 && (
              <Text style={styles.emptyText}>No vendors yet.</Text>
            )}
          </>
        ) : (
          <>
            {orders.map((o) => (
              <View key={o.id} style={styles.card}>
                <View style={styles.cardBody}>
                  <Text style={styles.cardTitle} numberOfLines={1}>
                    {o.id.slice(0, 8)} · ${Number(o.total_amount).toFixed(2)}
                  </Text>
                  <Text style={styles.cardSub}>
                    {new Date(o.created_at).toLocaleString()}
                  </Text>
                  <View
                    style={[
                      styles.statusChip,
                      {
                        backgroundColor:
                          (STATUS_COLORS[o.status] ?? Colors.gray[500]) + '20',
                      },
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
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  <View style={styles.actionRow}>
                    {ORDER_STATUSES.filter((s) => s !== o.status).map((s) => (
                      <TouchableOpacity
                        key={s}
                        style={styles.statusOption}
                        onPress={() => changeOrderStatus(o, s)}
                      >
                        <Text style={styles.statusOptionText}>{s.replace(/_/g, ' ')}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </ScrollView>
              </View>
            ))}
            {orders.length === 0 && (
              <Text style={styles.emptyText}>No orders yet.</Text>
            )}
          </>
        )}
        <View style={{ height: Spacing['3xl'] }} />
      </ScrollView>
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
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.lg,
    backgroundColor: Colors.primary,
  },
  headerTitle: {
    fontSize: FontSize.lg,
    fontFamily: FontFamily.bold,
    color: Colors.white,
  },
  headerSub: {
    fontSize: FontSize.xs,
    fontFamily: FontFamily.normal,
    color: Colors.white + 'CC',
  },
  signOutBtn: {
    width: 38,
    height: 38,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.white + '25',
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentRow: {
    flexDirection: 'row',
    backgroundColor: Colors.white,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    gap: Spacing.sm,
  },
  segment: {
    flex: 1,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.gray[100],
    alignItems: 'center',
  },
  segmentActive: {
    backgroundColor: Colors.primary,
  },
  segmentText: {
    fontSize: FontSize.sm,
    fontFamily: FontFamily.medium,
    color: Colors.text.secondary,
  },
  segmentTextActive: {
    color: Colors.white,
    fontFamily: FontFamily.semibold,
  },
  scroll: {
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  loader: {
    marginTop: Spacing['3xl'],
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  statCard: {
    flexBasis: '47%',
    flexGrow: 1,
    backgroundColor: Colors.white,
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
    alignItems: 'center',
    ...Shadow.sm,
  },
  statValue: {
    fontSize: FontSize.xl,
    fontFamily: FontFamily.bold,
    color: Colors.primary,
  },
  statLabel: {
    fontSize: FontSize.xs,
    fontFamily: FontFamily.medium,
    color: Colors.text.secondary,
    marginTop: 2,
  },
  card: {
    backgroundColor: Colors.white,
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
    ...Shadow.sm,
  },
  cardBody: {
    gap: Spacing.xs,
  },
  cardTitle: {
    fontSize: FontSize.md,
    fontFamily: FontFamily.semibold,
    color: Colors.text.primary,
  },
  cardSub: {
    fontSize: FontSize.xs,
    fontFamily: FontFamily.normal,
    color: Colors.text.secondary,
  },
  statusChip: {
    alignSelf: 'flex-start',
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
    borderRadius: BorderRadius.full,
    marginTop: 2,
  },
  statusText: {
    fontSize: FontSize.xs,
    fontFamily: FontFamily.semibold,
  },
  actionRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: Spacing.md,
  },
  actionBtn: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.md,
  },
  actionText: {
    fontSize: FontSize.sm,
    fontFamily: FontFamily.semibold,
  },
  statusOption: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.gray[100],
  },
  statusOptionText: {
    fontSize: FontSize.xs,
    fontFamily: FontFamily.medium,
    color: Colors.text.primary,
  },
  emptyText: {
    fontSize: FontSize.md,
    fontFamily: FontFamily.normal,
    color: Colors.text.secondary,
    textAlign: 'center',
    marginTop: Spacing['3xl'],
  },
});
