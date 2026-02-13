import React, { useState, useEffect } from 'react';
import {
    View, Text, StyleSheet, ScrollView, ActivityIndicator, Dimensions, RefreshControl
} from 'react-native';
import { LineChart } from 'react-native-chart-kit';
import api from '../lib/api';
import { Colors } from '../lib/colors';

const screenWidth = Dimensions.get('window').width;

export default function SalesScreen() {
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [stats, setStats] = useState({ totalRevenue: 0, totalOrders: 0, totalCustomers: 0 });
    const [forecast, setForecast] = useState(null);
    const [products, setProducts] = useState([]);

    const fetchData = async () => {
        try {
            const [statsRes, aiRes, productsRes] = await Promise.all([
                api.get('/sales/stats'),
                api.get('/ai/predict').catch(() => null),
                api.get('/products').catch(() => ({ data: [] })),
            ]);

            setStats(statsRes.data);
            if (aiRes) setForecast(aiRes.data);
            setProducts(productsRes.data);
        } catch (error) {
            console.error('Failed to fetch sales data', error);
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    useEffect(() => { fetchData(); }, []);

    const onRefresh = () => { setRefreshing(true); fetchData(); };

    const formatCurrency = (value) => '₹' + Number(value).toLocaleString('en-IN', { maximumFractionDigits: 0 });

    // --- AI Prediction Data (Same as web) ---
    const allPredictions = [
        { item: "Gaming Laptop", category: "Electronics", forecast: 12, confidence: "High" },
        { item: "Wireless Mouse", category: "Electronics", forecast: 25, confidence: "Medium" },
        { item: "Mechanical Keyboard", category: "Electronics", forecast: 80, confidence: "High" },
        { item: "USB-C Hub", category: "Electronics", forecast: 30, confidence: "Medium" },
        { item: "Monitor 24 inch", category: "Electronics", forecast: 150, confidence: "High" },
        { item: "Graphics Card", category: "Electronics", forecast: 600, confidence: "Low" },
        { item: "Cheese Balls", category: "Groceries", forecast: 85, confidence: "High" },
        { item: "Coca Cola", category: "Groceries", forecast: 107, confidence: "High" },
        { item: "Brown Bread", category: "Groceries", forecast: 43, confidence: "Medium" },
        { item: "Milk 1L", category: "Groceries", forecast: 90, confidence: "High" },
        { item: "Eggs Dozen", category: "Groceries", forecast: 60, confidence: "Medium" },
        { item: "Rice 5kg", category: "Groceries", forecast: 20, confidence: "High" },
        { item: "Cotton T-Shirt", category: "Clothing", forecast: 86, confidence: "Medium" },
        { item: "Blue Jeans", category: "Clothing", forecast: 40, confidence: "High" },
        { item: "Sneakers", category: "Clothing", forecast: 60, confidence: "Medium" },
        { item: "Winter Jacket", category: "Clothing", forecast: 3, confidence: "Low" },
        { item: "Cap", category: "Clothing", forecast: 10, confidence: "Medium" },
    ];

    const userCategories = new Set(products.map(p => p.category));
    const relevantPredictions = allPredictions.filter(p => userCategories.has(p.category));

    // Chart data
    const chartData = forecast && forecast.history ? forecast.history : [0, 0, 0, 0, 0, 0, 0];
    const dayLabels = [];
    for (let i = 6; i >= 0; i--) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        dayLabels.push(d.toLocaleDateString('en', { weekday: 'short' }));
    }

    const getConfidenceStyle = (c) => {
        if (c === 'High') return { backgroundColor: Colors.confidenceHigh.bg, color: Colors.confidenceHigh.text };
        if (c === 'Medium') return { backgroundColor: Colors.confidenceMedium.bg, color: Colors.confidenceMedium.text };
        return { backgroundColor: Colors.confidenceLow.bg, color: Colors.confidenceLow.text };
    };

    if (loading) {
        return <View style={styles.loadingContainer}><ActivityIndicator size="large" color={Colors.emerald} /></View>;
    }

    return (
        <ScrollView
            style={styles.container}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[Colors.emerald]} />}
        >
            <Text style={styles.pageTitle}>Sales Analysis</Text>

            {/* Revenue Chart */}
            <View style={styles.card}>
                <Text style={styles.cardTitle}>📊 Weekly Revenue</Text>
                <LineChart
                    data={{
                        labels: dayLabels,
                        datasets: [{ data: chartData.map(v => Number(v) || 0) }],
                    }}
                    width={screenWidth - 48}
                    height={220}
                    yAxisLabel="₹"
                    chartConfig={{
                        backgroundColor: Colors.surface,
                        backgroundGradientFrom: Colors.surface,
                        backgroundGradientTo: Colors.surface,
                        decimalCount: 0,
                        color: (opacity = 1) => `rgba(5, 150, 105, ${opacity})`,
                        labelColor: () => Colors.textSecondary,
                        propsForDots: { r: '4', strokeWidth: '2', stroke: Colors.emerald },
                    }}
                    bezier
                    style={styles.chart}
                />
            </View>

            {/* Stats Row */}
            <View style={styles.statsRow}>
                <View style={styles.miniStatCard}>
                    <Text style={styles.miniStatLabel}>Revenue</Text>
                    <Text style={styles.miniStatValue}>{formatCurrency(stats.totalRevenue)}</Text>
                </View>
                <View style={styles.miniStatCard}>
                    <Text style={styles.miniStatLabel}>Orders</Text>
                    <Text style={styles.miniStatValue}>{stats.totalOrders}</Text>
                </View>
                <View style={styles.miniStatCard}>
                    <Text style={styles.miniStatLabel}>Customers</Text>
                    <Text style={styles.miniStatValue}>{stats.totalCustomers}</Text>
                </View>
            </View>

            {/* AI Prediction Table */}
            {relevantPredictions.length > 0 && (
                <View style={styles.predictionCard}>
                    <View style={styles.predictionHeader}>
                        <Text style={styles.predictionIcon}>🧠</Text>
                        <View>
                            <Text style={styles.predictionTitle}>AI Inventory Forecast (Next 30 Days)</Text>
                            <Text style={styles.predictionSubtitle}>
                                Neural Network predictions tailored to your{' '}
                                <Text style={{ color: Colors.violet, fontWeight: '600' }}>
                                    {Array.from(userCategories).join(', ')}
                                </Text>{' '}
                                inventory
                            </Text>
                        </View>
                    </View>

                    {/* Table Header */}
                    <View style={styles.tableHeader}>
                        <Text style={[styles.tableHeaderText, { flex: 2 }]}>Product</Text>
                        <Text style={[styles.tableHeaderText, { flex: 1.5 }]}>Category</Text>
                        <Text style={[styles.tableHeaderText, { flex: 1 }]}>Demand</Text>
                        <Text style={[styles.tableHeaderText, { flex: 1 }]}>AI Score</Text>
                    </View>

                    {/* Table Rows */}
                    {relevantPredictions.map((p, index) => {
                        const cs = getConfidenceStyle(p.confidence);
                        return (
                            <View key={p.item} style={[styles.tableRow, index % 2 === 0 && styles.tableRowAlt]}>
                                <Text style={[styles.tableCell, { flex: 2, fontWeight: '600' }]}>{p.item}</Text>
                                <Text style={[styles.tableCell, { flex: 1.5 }]}>{p.category}</Text>
                                <Text style={[styles.tableCell, { flex: 1, color: Colors.violet, fontWeight: '700' }]}>{p.forecast}</Text>
                                <View style={{ flex: 1 }}>
                                    <View style={[styles.badge, { backgroundColor: cs.backgroundColor }]}>
                                        <Text style={[styles.badgeText, { color: cs.color }]}>{p.confidence}</Text>
                                    </View>
                                </View>
                            </View>
                        );
                    })}
                </View>
            )}

            <View style={{ height: 30 }} />
        </ScrollView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: Colors.background, padding: 16 },
    loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: Colors.background },
    pageTitle: { fontSize: 26, fontWeight: '700', color: Colors.textPrimary, marginBottom: 16, marginTop: 8 },
    card: {
        backgroundColor: Colors.surface, borderRadius: 16, padding: 16, marginBottom: 16,
        shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 8, elevation: 3
    },
    cardTitle: { fontSize: 16, fontWeight: '600', color: Colors.textPrimary, marginBottom: 12 },
    chart: { borderRadius: 12, marginLeft: -8 },
    statsRow: { flexDirection: 'row', gap: 8, marginBottom: 16 },
    miniStatCard: {
        flex: 1, backgroundColor: Colors.surface, borderRadius: 12, padding: 12, alignItems: 'center',
        shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.04, shadowRadius: 4, elevation: 2
    },
    miniStatLabel: { fontSize: 11, color: Colors.textSecondary, fontWeight: '500' },
    miniStatValue: { fontSize: 16, fontWeight: '700', color: Colors.textPrimary, marginTop: 4 },
    predictionCard: {
        backgroundColor: '#faf5ff', borderRadius: 16, padding: 16, borderWidth: 1, borderColor: '#e9e5ff',
    },
    predictionHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, marginBottom: 16 },
    predictionIcon: { fontSize: 24 },
    predictionTitle: { fontSize: 16, fontWeight: '600', color: Colors.textPrimary },
    predictionSubtitle: { fontSize: 12, color: Colors.textSecondary, marginTop: 2 },
    tableHeader: { flexDirection: 'row', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: Colors.border },
    tableHeaderText: { fontSize: 12, fontWeight: '600', color: Colors.textSecondary },
    tableRow: { flexDirection: 'row', paddingVertical: 10, alignItems: 'center', borderBottomWidth: 0.5, borderBottomColor: '#f0e8ff' },
    tableRowAlt: { backgroundColor: 'rgba(124, 58, 237, 0.03)' },
    tableCell: { fontSize: 13, color: Colors.textPrimary },
    badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 12, alignSelf: 'flex-start' },
    badgeText: { fontSize: 11, fontWeight: '600' },
});
