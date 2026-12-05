import { createClient } from "@/lib/supabase/server";
import { NextResponse } from "next/server";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const query = searchParams.get("q");

  const supabase = await createClient();

  let dbQuery = supabase
    .from("products")
    .select("id, code, designation, pu, ref, packaging_qty, category, image_url, stock")
    .order("code", { ascending: true });

  if (query && query.trim().length > 0) {
    dbQuery = dbQuery.or(`designation.ilike.%${query}%,code.ilike.%${query}%`).limit(50);
  } else {
    dbQuery = dbQuery.limit(300);
  }

  const { data: products, error } = await dbQuery;

  if (error) {
    return NextResponse.json({ error: error.message, products: [] }, { status: 500 });
  }

  const list = (products || []).map((p: any) => {
    const rawDes = p.designation || p.name || `Article ${p.code}`;
    const bareDes = String(rawDes).replace(new RegExp(`^${p.code}\\s+`), '').trim() || rawDes;
    return {
      id: p.id,
      code: p.code,
      designation: bareDes,
      pu: Number(p.pu) || 0,
      ref: p.ref || null,
      packaging_qty: Number(p.packaging_qty) || 1,
      stock: Number(p.stock) || 0,
      category: p.category || null,
      image_url: p.image_url || null,
    };
  });

  return NextResponse.json({ products: list });
}