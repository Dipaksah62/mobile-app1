import React, { useState, useEffect } from 'react';
import {
    View, Text, StyleSheet, ScrollView, ActivityIndicator, RefreshControl
} from 'react-native';
import api from '../lib/api';
import { Colors } from '../lib/colors';
import AsyncStorage from '@react-native-async-storage/async-storage';

export default function DashboardScreen() {
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [businessName, setBusinessName] = useState('');
    const [stats, setStats] = useState({
        totalRevenue: 0,
        totalOrders: 0,
        totalCustomers: 0
    });
    const [forecast, setForecast] = useState(null);

    const fetchData = async () => {
        try {
            const name = await AsyncStorage.getItem('businessName');
            setBusinessName(name || 'Dashboard');

            const [statsRes, aiRes] = await Promise.all([
                api.get('/sales/stats'),
                api.get('/ai/predict').catch(() => null)
            ]);

            setStats(statsRes.data);
            if (aiRes) setForecast(aiRes.data);
        } catch (error) {
            console.error('Failed to fetch dashboard data', error);
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    useEffect(() => { fetchData(); }, []);

    const onRefresh = () => { setRefreshing(true); fetchData(); };

    const formatCurrency = (value) => {
        return '₹' + Number(value).toLocaleString('en-IN', { maximumFractionDigits: 0 });
    };

    if (loading) {
        return (
            <View style={styles.loadingContainer}>
                <ActivityIndicator size="large" color={Colors.emerald} />
            </View>
        );
    }

    return (
        <ScrollView
            style={styles.container}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[Colors.emerald]} />}
        >
            <Text style={styles.header}>👋 Welcome, {businessName}</Text>
            <Text style={styles.subHeader}>Here's your overview</Text>

            {/* AI Forecast Card */}
            <View style={styles.forecastCard}>
                <View style={styles.forecastBadge}>
                    <Text style={styles.forecastBadgeText}>✨ AI Revenue Forecast (Next 24h)</Text>
                </View>
                <Text style={styles.forecastValue}>
                    {forecast ? formatCurrency(forecast.prediction) : '—'}
                </Text>
                <Text style={styles.forecastNote}>Predicted based on your last 7 days of performance.</Text>
            </View>

            {/* Stats Grid */}
            <View style={styles.statsGrid}>
                <View style={styles.statCard}>
                    <Text style={styles.statIcon}>💰</Text>
                    <Text style={styles.statLabel}>Total Revenue</Text>
                    <Text style={styles.statValue}>{formatCurrency(stats.totalRevenue)}</Text>
                    <Text style={styles.statChange}>+20.1% from last month</Text>
                </View>

                <View style={styles.statCard}>
                    <Text style={styles.statIcon}>🛒</Text>
                    <Text style={styles.statLabel}>Total Orders</Text>
                    <Text style={styles.statValue}>{stats.totalOrders}</Text>
                    <Text style={styles.statChange}>+180.1% from last month</Text>
                </View>

                <View style={styles.statCard}>
                    <Text style={styles.statIcon}>👥</Text>
                    <Text style={styles.statLabel}>Total Customers</Text>
                    <Text style={styles.statValue}>{stats.totalCustomers}</Text>
                    <Text style={styles.statChange}>+19% from last month</Text>
                </View>
            </View>
        </ScrollView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: Colors.background,
        padding: 16,
    },
    loadingContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: Colors.background,
    },
    header: {
        fontSize: 26,
        fontWeight: '700',
        color: Colors.textPrimary,
        marginTop: 8,
    },
    subHeader: {
        fontSize: 14,
        color: Colors.textSecondary,
        marginBottom: 20,
    },
    forecastCard: {
        backgroundColor: '#f5f3ff',
        borderRadius: 16,
        padding: 20,
        marginBottom: 20,
        borderWidth: 1,
        borderColor: '#e9e5ff',
    },
    forecastBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 12,
    },
    forecastBadgeText: {
        fontSize: 14,
        fontWeight: '600',
        color: Colors.violet,
    },
    forecastValue: {
        fontSize: 36,
        fontWeight: '700',
        color: Colors.textPrimary,
    },
    forecastNote: {
        fontSize: 13,
        color: Colors.textSecondary,
        marginTop: 4,
    },
    statsGrid: {
        gap: 12,
    },
    statCard: {
        backgroundColor: Colors.surface,
        borderRadius: 12,
        padding: 16,
        marginBottom: 12,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.05,
        shadowRadius: 6,
        elevation: 3,
    },
    statIcon: {
        fontSize: 24,
        marginBottom: 8,
    },
    statLabel: {
        fontSize: 13,
        color: Colors.textSecondary,
        fontWeight: '500',
    },
    statValue: {
        fontSize: 24,
        fontWeight: '700',
        color: Colors.textPrimary,
        marginTop: 2,
    },
    statChange: {
        fontSize: 12,
        color: Colors.textMuted,
        marginTop: 4,
    },
});
