import mongoose, { Schema, Document, Model } from "mongoose";

export type ProductCategory =
    | "Kuliner"
    | "Fashion"
    | "Kerajinan"
    | "Jasa"
    | "Retail"
    | "Teknologi"
    | "Kecantikan"
    | "Kesehatan"
    | "Perlengkapan Rumah"
    | "Edukasi"
    | "Sayur Organik"
    | "Buah Tropis"
    | "Gandum & Biji"
    | "Rempah & Bumbu"
    | "Lainnya";

export type ProductUnit =
    | "pcs"
    | "paket"
    | "box"
    | "set"
    | "botol"
    | "porsi"
    | "lusin"
    | "meter"
    | "jam"
    | "jasa"
    | "kg"
    | "gram"
    | "ikat"
    | "buah"
    | "liter"
    | "karung";

export type ProductStatus = "Aktif" | "Habis" | "Ditarik";

export interface IProduct extends Document {
    name: string;
    description: string;
    farmerId: mongoose.Types.ObjectId;
    farmerName: string;
    farmerLocation: string;
    price: number;
    stock: number;
    unit: ProductUnit;
    category: ProductCategory;
    imageUrl?: string;
    badge?: string;
    qrCodeUrl?: string;
    status: ProductStatus;
    createdAt: Date;
    updatedAt: Date;
}

const ProductSchema: Schema = new Schema(
    {
        name: { type: String, required: true },
        description: { type: String, required: true },
        farmerId: { type: Schema.Types.ObjectId, ref: "User", required: true },
        farmerName: { type: String, required: true },
        farmerLocation: { type: String, required: true },
        price: { type: Number, required: true },
        stock: { type: Number, required: true },
        unit: {
            type: String,
            required: true,
            enum: ["pcs", "paket", "box", "set", "botol", "porsi", "lusin", "meter", "jam", "jasa", "kg", "gram", "ikat", "buah", "liter", "karung"],
            default: "pcs",
        },
        category: {
            type: String,
            required: true,
            enum: ["Kuliner", "Fashion", "Kerajinan", "Jasa", "Retail", "Teknologi", "Kecantikan", "Kesehatan", "Perlengkapan Rumah", "Edukasi", "Sayur Organik", "Buah Tropis", "Gandum & Biji", "Rempah & Bumbu", "Lainnya"],
            default: "Lainnya",
        },
        imageUrl: { type: String },
        badge: { type: String },
        qrCodeUrl: { type: String },
        status: {
            type: String,
            enum: ["Aktif", "Habis", "Ditarik"],
            default: "Aktif",
        },
    },
    { timestamps: true }
);

if (process.env.NODE_ENV === "development" && mongoose.models.Product) {
    delete mongoose.models.Product;
}

export const Product: Model<IProduct> =
    mongoose.model<IProduct>("Product", ProductSchema);
