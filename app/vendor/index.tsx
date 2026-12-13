/**
 * Vendor Dashboard
 * Store stats, quick links to products/orders, sign out.
 * Data: GET /vendor/dashboard (stats, recentOrders)
 */

import { useAuth } from '@/contexts/auth-context';
import { vendorApi } from '@/src/api/vendorApi';
import { BorderRadius, Colors, FontFamily, FontSize, Shadow, Spacing } from '@/src/theme';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function VendorDashboardScreen() {
  const router = useRouter();
  const { user, signOut } = useAuth();
  const [stats, setStats] = useState<any>(null);
  const [recentOrders, setRecentOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = async () => {
    try {
      const res = await vendorApi.dashboard();
      setStats(res.data?.stats ?? {});
      setRecentOrders(res.data?.recentOrders ?? []);
    } catch (e) {
      console.warn('Vendor dashboard load failed:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const storeName = user?.name ?? 'My Store';

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        {/* Header */}
        <LinearGradient
          colors={Colors.gradientHero as unknown as [string, string]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.header}
        >
          <View style={styles.profileRow}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>
                {storeName.charAt(0).toUpperCase()}
              </Text>
            </View>
            <View style={styles.profileInfo}>
              <Text style={styles.helloLabel}>Vendor Dashboard</Text>
              <Text style={styles.storeName} numberOfLines={1}>
                {storeName}
              </Text>
              <Text style={styles.storeEmail} numberOfLines={1}>
                {user?.email ?? ''}
              </Text>
            </View>
            <TouchableOpacity
              style={styles.signOutBtn}
              onPress={() => signOut()}
            >
              <Ionicons name="log-out-outline" size={22} color={Colors.white} />
            </TouchableOpacity>
          </View>
        </LinearGradient>

        {/* Stats */}
        {loading ? (
          <ActivityIndicator
            style={styles.loader}
            size="large"
            color={Colors.primary}
          />
        ) : (
          <View style={styles.statsRow}>
            <View style={styles.statCard}>
              <Text style={styles.statValue}>{stats?.totalSales ?? 0}</Text>
              <Text style={styles.statLabel}>Total Sales ($)</Text>
            </View>
            <View style={styles.statCard}>
              <Text style={styles.statValue}>{stats?.totalOrders ?? 0}</Text>
              <Text style={styles.statLabel}>Orders</Text>
            </View>
            <View style={styles.statCard}>
              <Text style={styles.statValue}>{stats?.totalProducts ?? 0}</Text>
              <Text style={styles.statLabel}>Products</Text>
            </View>
            <View style={styles.statCard}>
              <Text style={styles.statValue}>{stats?.totalCustomers ?? 0}</Text>
              <Text style={styles.statLabel}>Customers</Text>
            </View>
          </View>
        )}

        {/* Quick links */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Manage</Text>
          <View style={styles.menuCard}>
            <TouchableOpacity
              style={[styles.menuItem, styles.menuBorder]}
              onPress={() => router.push('/vendor/products')}
            >
              <View style={[styles.menuIconWrap, { backgroundColor: Colors.primaryFaded }]}>
                <Ionicons name="cube-outline" size={20} color={Colors.primary} />
              </View>
              <Text style={styles.menuLabel}>My Products</Text>
              <Ionicons name="chevron-forward" size={18} color={Colors.gray[400]} />
            </TouchableOpacity>
            <TouchableOpacity style={styles.menuItem} onPress={() => router.push('/vendor/orders')}>
              <View style={[styles.menuIconWrap, { backgroundColor: Colors.secondaryFaded }]}>
                <Ionicons name="receipt-outline" size={20} color={Colors.secondary} />
              </View>
              <Text style={styles.menuLabel}>Orders</Text>
              <Ionicons name="chevron-forward" size={18} color={Colors.gray[400]} />
            </TouchableOpacity>
          </View>
        </View>

        {/* Recent orders */}
        {!loading && recentOrders.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Recent Orders</Text>
            <View style={styles.menuCard}>
              {recentOrders.slice(0, 5).map((o, i) => (
                <View
                  key={o.id}
                  style={[
                    styles.recentRow,
                    i < Math.min(recentOrders.length, 5) - 1 && styles.menuBorder,
                  ]}
                >
                  <View style={styles.recentInfo}>
                    <Text style={styles.recentTitle} numberOfLines={1}>
                      {o.order_number || o.id.slice(0, 8)}
                    </Text>
                    <Text style={styles.recentSub}>
                      {o.customer} · {new Date(o.date).toLocaleDateString()}
                    </Text>
                  </View>
                  <Text style={styles.recentTotal}>${Number(o.total).toFixed(2)}</Text>
                </View>
              ))}
            </View>
          </View>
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
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing['2xl'],
  },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.white + '30',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: Colors.white + '60',
  },
  avatarText: {
    fontSize: FontSize.xl,
    fontFamily: FontFamily.bold,
    color: Colors.white,
  },
  profileInfo: {
    flex: 1,
    marginLeft: Spacing.md,
  },
  helloLabel: {
    fontSize: FontSize.xs,
    fontFamily: FontFamily.medium,
    color: Colors.white + 'CC',
  },
  storeName: {
    fontSize: FontSize.lg,
    fontFamily: FontFamily.bold,
    color: Colors.white,
  },
  storeEmail: {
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
  loader: {
    marginTop: Spacing['2xl'],
  },
  statsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    marginTop: -Spacing['2xl'],
  },
  statCard: {
    flexBasis: '47%',
    flexGrow: 1,
    backgroundColor: Colors.white,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    alignItems: 'center',
    ...Shadow.sm,
  },
  statValue: {
    fontSize: FontSize.lg,
    fontFamily: FontFamily.bold,
    color: Colors.primary,
  },
  statLabel: {
    fontSize: FontSize.xs,
    fontFamily: FontFamily.medium,
    color: Colors.text.secondary,
    marginTop: 2,
  },
  section: {
    paddingHorizontal: Spacing.lg,
    marginBottom: Spacing.lg,
  },
  sectionTitle: {
    fontSize: FontSize.sm,
    fontFamily: FontFamily.semibold,
    color: Colors.text.secondary,
    marginBottom: Spacing.sm,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  menuCard: {
    backgroundColor: Colors.white,
    borderRadius: BorderRadius.lg,
    ...Shadow.sm,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.lg,
  },
  menuBorder: {
    borderBottomWidth: 1,
    borderBottomColor: Colors.border.light,
  },
  menuIconWrap: {
    width: 36,
    height: 36,
    borderRadius: BorderRadius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuLabel: {
    flex: 1,
    fontSize: FontSize.md,
    fontFamily: FontFamily.medium,
    color: Colors.text.primary,
    marginLeft: Spacing.md,
  },
  recentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  recentInfo: {
    flex: 1,
  },
  recentTitle: {
    fontSize: FontSize.sm,
    fontFamily: FontFamily.semibold,
    color: Colors.text.primary,
  },
  recentSub: {
    fontSize: FontSize.xs,
    fontFamily: FontFamily.normal,
    color: Colors.text.secondary,
    marginTop: 2,
  },
  recentTotal: {
    fontSize: FontSize.sm,
    fontFamily: FontFamily.bold,
    color: Colors.primary,
  },
});
