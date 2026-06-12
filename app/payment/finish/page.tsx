"use client";

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useCart } from '@/components/CartContext';

export default function PaymentFinishPage() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const { clearCart } = useCart();
    const redirectedRef = useRef(false);
    const [message, setMessage] = useState("Transaksi Anda telah berhasil diproses. Status pesanan Anda akan segera diperbarui.");
    const [primaryHref, setPrimaryHref] = useState("/marketplace/orders");
    const [primaryLabel, setPrimaryLabel] = useState("Kelola Pesanan");

    useEffect(() => {
        if (redirectedRef.current) return;
        const orderIdFromUrl = searchParams.get("order_id");
        const pendingInvestmentRaw = localStorage.getItem("bizfun_pending_investment");

        if (orderIdFromUrl?.startsWith("INV-") || pendingInvestmentRaw) {
            redirectedRef.current = true;

            let pendingInvestment: { orderId?: string; campaignId?: string; returnUrl?: string } = {};
            try {
                pendingInvestment = pendingInvestmentRaw ? JSON.parse(pendingInvestmentRaw) : {};
            } catch {
                localStorage.removeItem("bizfun_pending_investment");
            }
            const orderId = orderIdFromUrl?.startsWith("INV-") ? orderIdFromUrl : pendingInvestment.orderId;
            const returnUrl = pendingInvestment.returnUrl || (pendingInvestment.campaignId ? `/crowdfunding/${pendingInvestment.campaignId}` : "/crowdfunding");

            setMessage("Pembayaran pendanaan berhasil. Sistem sedang memperbarui dana terkumpul proyek.");
            setPrimaryHref(returnUrl);
            setPrimaryLabel("Lihat Proyek");

            fetch("/api/investments/confirm", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ orderId }),
            })
                .then(async (res) => {
                    const json = await res.json();
                    if (!res.ok || !json.success) {
                        throw new Error(json.message || "Gagal mengonfirmasi pendanaan");
                    }
                    localStorage.removeItem("bizfun_pending_investment");
                    setMessage("Pendanaan berhasil disimpan dan dana terkumpul proyek sudah diperbarui.");
                    window.setTimeout(() => router.replace(returnUrl), 1200);
                })
                .catch((error) => {
                    setMessage(error instanceof Error ? error.message : "Gagal mengonfirmasi pendanaan");
                });
            return;
        }

        const pendingCheckout = localStorage.getItem('freshchain_pending_checkout');
        if (!pendingCheckout) return;

        redirectedRef.current = true;
        try {
            const pending = JSON.parse(pendingCheckout);
            if (pending.shouldClearCart) clearCart();
        } catch {
            clearCart();
        }

        router.replace('/marketplace/orders?tab=packed');
    }, [clearCart, router, searchParams]);

    return (
        <div className="min-h-screen flex flex-col items-center justify-center bg-gray-50 p-4">
            <div className="bg-white p-8 rounded-2xl shadow-sm text-center max-w-md w-full">
                <div className="w-16 h-16 bg-green-100 text-green-500 rounded-full flex items-center justify-center mx-auto mb-4">
                    <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7"></path>
                    </svg>
                </div>
                <h1 className="text-2xl font-bold text-gray-800 mb-2">Pembayaran Berhasil!</h1>
                <p className="text-gray-600 mb-6">
                    Terima kasih. {message}
                </p>
                <div className="flex flex-col space-y-3">
                    <Link href={primaryHref} className="inline-block bg-green-600 text-white px-6 py-2 rounded-lg font-medium hover:bg-green-700 transition-colors">
                        {primaryLabel}
                    </Link>
                    <Link href="/marketplace" className="inline-block bg-gray-100 text-gray-700 px-6 py-2 rounded-lg font-medium hover:bg-gray-200 transition-colors">
                        Kembali Belanja
                    </Link>
                </div>
            </div>
        </div>
    );
}
