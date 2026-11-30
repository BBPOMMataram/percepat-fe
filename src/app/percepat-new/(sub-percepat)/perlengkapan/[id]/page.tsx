import DetailInventoryItem from '@/components/percepat-new/detail/DetailInventoryItem';

export const metadata = {
    title: 'Informasi Detail Perlengkapan Kebersihan',
    description: 'Detail informasi dan sisa stok Perlengkapan Kebersihan BBPOM di Mataram',
};

export default function DetailPerlengkapanPage() {
    return <DetailInventoryItem category="perlengkapan" />;
}
