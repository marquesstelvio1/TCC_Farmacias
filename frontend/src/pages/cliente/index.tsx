import React, { useState, useEffect } from 'react';
import { 
  Search, 
  Camera, 
  ShoppingCart, 
  MapPin, 
  Star, 
  Calendar, 
  ChevronRight, 
  Plus, 
  Home, 
  Grid3X3, 
  Compass, 
  Lightbulb, 
  User, 
  Pill, 
  Sun, 
  Droplets,
  Baby,
  Building2,
  Menu,
  X
} from 'lucide-react';

const PrimaryGreen = '#0b3829';
const LightGreen = '#104e38';
const LightGrayBg = '#f8f9f8';

export default function ClientePage() {
  const [isMobile, setIsMobile] = useState(true);
  const [isDesktop, setIsDesktop] = useState(false);
  const [carrinho, setCarrinho] = useState<number>(0);
  const [carrinhoOpen, setCarrinhoOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    const checkScreenSize = () => {
      const mobile = window.innerWidth < 768;
      setIsMobile(mobile);
      setIsDesktop(!mobile);
    };

    checkScreenSize();
    window.addEventListener('resize', checkScreenSize);
    return () => window.removeEventListener('resize', checkScreenSize);
  }, []);

  return (
    <div className={`${isMobile ? 'max-w-md mx-auto' : 'max-w-7xl mx-auto'} bg-white min-h-screen font-sans relative ${isMobile ? 'pb-20' : ''}`}>
      {/* Mobile Header */}
      {isMobile && (
        <header className="p-4 flex items-center justify-between">
          <h1 className="text-2xl font-bold" style={{ color: PrimaryGreen }}>cuida+</h1>
          <button onClick={() => setCarrinhoOpen(true)} className="p-2 rounded-full bg-green-50 hover:bg-green-100 transition-colors relative" style={{ color: PrimaryGreen }}>
            <ShoppingCart size={24} />
            {carrinho > 0 && (
              <span className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 text-white text-xs rounded-full flex items-center justify-center">
                {carrinho}
              </span>
            )}
          </button>
        </header>
      )}

      {/* Search Bar */}
      <div className={`${isMobile ? 'px-4' : 'px-8'} mb-6`}>
        <div className="flex items-center gap-2 bg-gray-100 rounded-full px-4 py-3 text-gray-500">
          <Search size={20} />
          <input 
            type="text" 
            placeholder="Pesquisar medicamentos e cuidados" 
            className="bg-transparent flex-grow outline-none text-sm" 
          />
          <button className="p-1 rounded-full hover:bg-gray-200">
            <Camera size={20} />
          </button>
        </div>
      </div>

      {/* Hero Banners */}
      <div className={`${isMobile ? 'px-4' : 'px-8'} mb-4 space-y-4`}>
        {/* Banner 1: Cuidado perto de ti */}
        <div className="text-white p-6 rounded-3xl" style={{ backgroundColor: PrimaryGreen }}>
          <div className="flex items-start justify-between">
            <div className="flex-1">
              <h2 className="text-xl font-bold mb-1">Cuidado perto de ti</h2>
              <p className="text-sm opacity-80 mb-4">Encontra farmácias na tua zona</p>
              <button className="bg-white text-green-900 font-semibold text-sm px-5 py-2 rounded-full hover:bg-gray-100 transition-colors">
                Explorar
              </button>
            </div>
            <div className="ml-4">
              <MapPin size={20} />
            </div>
          </div>
        </div>

        {/* Banner 2: Pontos */}
        <div className="text-white p-6 rounded-3xl" style={{ backgroundColor: LightGreen }}>
          <div className="flex items-start justify-between">
            <div className="flex-1">
              <h2 className="text-xl font-bold mb-1">Cuida de ti. Ganha por isso.</h2>
              <div className="flex items-center gap-2 mb-4">
                <Star size={16} fill="white" />
                <span className="text-sm opacity-90">240 pontos para usar</span>
              </div>
              <button className="bg-white text-green-900 font-semibold text-sm px-5 py-2 rounded-full hover:bg-gray-100 transition-colors">
                Ver
              </button>
            </div>
            <div className="ml-4">
              <Star size={20} fill="white" />
            </div>
          </div>
        </div>
      </div>

      {/* Reminder Card */}
      <div className={`${isMobile ? 'px-4' : 'px-8'} mb-6`}>
        <div className="p-4 rounded-2xl flex items-center gap-4 bg-green-50 border border-green-100 hover:bg-green-100 transition-colors cursor-pointer">
          <div className="w-10 h-10 rounded-full bg-white flex items-center justify-center" style={{ color: PrimaryGreen }}>
            <Calendar size={20} />
          </div>
          <div className="flex-1">
            <h3 className="font-bold text-sm" style={{ color: PrimaryGreen }}>Está quase na hora?</h3>
            <p className="text-xs text-gray-500">Repete a tua última compra</p>
          </div>
          <button className="p-2 rounded-full hover:bg-green-200" style={{ color: PrimaryGreen }}>
            <ChevronRight size={20} />
          </button>
        </div>
      </div>

      {/* Explorar Cuidados Section */}
      <div className={`${isMobile ? 'px-4' : 'px-8'} mb-6`}>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-bold text-gray-900">Explorar cuidados</h2>
          <button className="text-sm font-semibold hover:underline" style={{ color: PrimaryGreen }}>Ver tudo</button>
        </div>
        <div className={`grid ${isMobile ? 'grid-cols-4' : 'grid-cols-8'} gap-4`}>
          {[
            { name: 'Medicamentos', icon: <Pill size={28} style={{ color: PrimaryGreen }} /> },
            { name: 'Vitaminas', icon: <Sun size={28} style={{ color: PrimaryGreen }} /> },
            { name: 'Pele', icon: <Droplets size={28} style={{ color: PrimaryGreen }} /> },
            { name: 'Bebé', icon: <Baby size={28} style={{ color: PrimaryGreen }} /> },
          ].map((category) => (
            <div key={category.name} className="flex flex-col items-center gap-2">
              <div className="w-14 h-14 rounded-2xl bg-green-50 flex items-center justify-center hover:bg-green-100 transition-colors cursor-pointer">
                {category.icon}
              </div>
              <span className="text-xs text-gray-600 text-center">{category.name}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Mais Procurados Section */}
      <div className={`${isMobile ? 'px-4' : 'px-8'} mb-6`}>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-bold text-gray-900">Mais procurados</h2>
          <button className="text-sm font-semibold hover:underline" style={{ color: PrimaryGreen }}>Ver tudo</button>
        </div>
        <div className={`grid ${isMobile ? 'grid-cols-2' : 'grid-cols-4'} gap-4`}>
          {/* Product 1 */}
          <div className="bg-white rounded-2xl p-4 border border-gray-100 shadow-sm hover:shadow-md transition-shadow cursor-pointer">
            <div className="w-full h-24 bg-green-50 rounded-xl mb-3 flex items-center justify-center">
              <Pill size={48} style={{ color: PrimaryGreen }} />
            </div>
            <h3 className="font-semibold text-sm text-gray-900 mb-1">Vitamina C 1000 mg</h3>
            <p className="text-xs text-gray-500 mb-2">30 comprimidos</p>
            <div className="flex items-center justify-between">
              <span className="font-bold" style={{ color: PrimaryGreen }}>€ 8,49</span>
              <button onClick={() => setCarrinho(carrinho + 1)} className="w-8 h-8 rounded-full flex items-center justify-center text-white hover:opacity-90 transition-opacity" style={{ backgroundColor: PrimaryGreen }}>
                <Plus size={20} />
              </button>
            </div>
          </div>
          {/* Product 2 */}
          <div className="bg-white rounded-2xl p-4 border border-gray-100 shadow-sm hover:shadow-md transition-shadow cursor-pointer">
            <div className="w-full h-24 bg-green-50 rounded-xl mb-3 flex items-center justify-center">
              <Droplets size={48} style={{ color: PrimaryGreen }} />
            </div>
            <h3 className="font-semibold text-sm text-gray-900 mb-1">Creme hidratante</h3>
            <p className="text-xs text-gray-500 mb-2">Pele seca - 50 ml</p>
            <div className="flex items-center justify-between">
              <span className="font-bold" style={{ color: PrimaryGreen }}>€ 5,90</span>
              <button onClick={() => setCarrinho(carrinho + 1)} className="w-8 h-8 rounded-full flex items-center justify-center text-white hover:opacity-90 transition-opacity" style={{ backgroundColor: PrimaryGreen }}>
                <Plus size={20} />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Em Desconto Section */}
      <div className={`${isMobile ? 'px-4' : 'px-8'} mb-6`}>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-bold text-gray-900">Em desconto</h2>
          <button className="text-sm font-semibold hover:underline" style={{ color: PrimaryGreen }}>Ver todos</button>
        </div>
        {isMobile ? (
          <div className="flex gap-4 overflow-x-auto pb-2">
            {/* Discount Product 1 */}
            <div className="min-w-[160px] bg-white rounded-2xl p-4 border border-gray-100 shadow-sm relative hover:shadow-md transition-shadow cursor-pointer">
              <div className="absolute top-2 left-2 bg-red-500 text-white text-xs font-bold px-2 py-1 rounded-full">
                -20%
              </div>
              <div className="w-full h-24 bg-green-50 rounded-xl mb-3 flex items-center justify-center">
                <Sun size={48} style={{ color: PrimaryGreen }} />
              </div>
              <h3 className="font-semibold text-sm text-gray-900 mb-1">Protetor solar FPS 50</h3>
              <div className="flex items-center gap-2 mb-2">
                <span className="font-bold text-sm" style={{ color: PrimaryGreen }}>€ 14,40</span>
                <span className="text-xs text-gray-400 line-through">€ 17,90</span>
              </div>
              <button onClick={() => setCarrinho(carrinho + 1)} className="w-full py-2 rounded-full text-white text-sm font-semibold hover:opacity-90 transition-opacity" style={{ backgroundColor: PrimaryGreen }}>
                Adicionar
              </button>
            </div>
            {/* Discount Product 2 */}
            <div className="min-w-[160px] bg-white rounded-2xl p-4 border border-gray-100 shadow-sm relative hover:shadow-md transition-shadow cursor-pointer">
              <div className="absolute top-2 left-2 bg-red-500 text-white text-xs font-bold px-2 py-1 rounded-full">
                -20%
              </div>
              <div className="w-full h-24 bg-green-50 rounded-xl mb-3 flex items-center justify-center">
                <Pill size={48} style={{ color: PrimaryGreen }} />
              </div>
              <h3 className="font-semibold text-sm text-gray-900 mb-1">Multivitamínico</h3>
              <div className="flex items-center gap-2 mb-2">
                <span className="font-bold text-sm" style={{ color: PrimaryGreen }}>€ 9,90</span>
                <span className="text-xs text-gray-400 line-through">€ 12,40</span>
              </div>
              <button onClick={() => setCarrinho(carrinho + 1)} className="w-full py-2 rounded-full text-white text-sm font-semibold hover:opacity-90 transition-opacity" style={{ backgroundColor: PrimaryGreen }}>
                Adicionar
              </button>
            </div>
            {/* Discount Product 3 */}
            <div className="min-w-[160px] bg-white rounded-2xl p-4 border border-gray-100 shadow-sm relative hover:shadow-md transition-shadow cursor-pointer">
              <div className="absolute top-2 left-2 bg-red-500 text-white text-xs font-bold px-2 py-1 rounded-full">
                -20%
              </div>
              <div className="w-full h-24 bg-green-50 rounded-xl mb-3 flex items-center justify-center">
                <Droplets size={48} style={{ color: PrimaryGreen }} />
              </div>
              <h3 className="font-semibold text-sm text-gray-900 mb-1">Creme</h3>
              <div className="flex items-center gap-2 mb-2">
                <span className="font-bold text-sm" style={{ color: PrimaryGreen }}>€ 4,99</span>
                <span className="text-xs text-gray-400 line-through">€ 6,24</span>
              </div>
              <button onClick={() => setCarrinho(carrinho + 1)} className="w-full py-2 rounded-full text-white text-sm font-semibold hover:opacity-90 transition-opacity" style={{ backgroundColor: PrimaryGreen }}>
                Adicionar
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-4 gap-4">
            {/* Discount Product 1 */}
            <div className="bg-white rounded-2xl p-4 border border-gray-100 shadow-sm relative hover:shadow-md transition-shadow cursor-pointer">
              <div className="absolute top-2 left-2 bg-red-500 text-white text-xs font-bold px-2 py-1 rounded-full">
                -20%
              </div>
              <div className="w-full h-24 bg-green-50 rounded-xl mb-3 flex items-center justify-center">
                <Sun size={48} style={{ color: PrimaryGreen }} />
              </div>
              <h3 className="font-semibold text-sm text-gray-900 mb-1">Protetor solar FPS 50</h3>
              <div className="flex items-center gap-2 mb-2">
                <span className="font-bold text-sm" style={{ color: PrimaryGreen }}>€ 14,40</span>
                <span className="text-xs text-gray-400 line-through">€ 17,90</span>
              </div>
              <button onClick={() => setCarrinho(carrinho + 1)} className="w-full py-2 rounded-full text-white text-sm font-semibold hover:opacity-90 transition-opacity" style={{ backgroundColor: PrimaryGreen }}>
                Adicionar
              </button>
            </div>
            {/* Discount Product 2 */}
            <div className="bg-white rounded-2xl p-4 border border-gray-100 shadow-sm relative hover:shadow-md transition-shadow cursor-pointer">
              <div className="absolute top-2 left-2 bg-red-500 text-white text-xs font-bold px-2 py-1 rounded-full">
                -20%
              </div>
              <div className="w-full h-24 bg-green-50 rounded-xl mb-3 flex items-center justify-center">
                <Pill size={48} style={{ color: PrimaryGreen }} />
              </div>
              <h3 className="font-semibold text-sm text-gray-900 mb-1">Multivitamínico</h3>
              <div className="flex items-center gap-2 mb-2">
                <span className="font-bold text-sm" style={{ color: PrimaryGreen }}>€ 9,90</span>
                <span className="text-xs text-gray-400 line-through">€ 12,40</span>
              </div>
              <button onClick={() => setCarrinho(carrinho + 1)} className="w-full py-2 rounded-full text-white text-sm font-semibold hover:opacity-90 transition-opacity" style={{ backgroundColor: PrimaryGreen }}>
                Adicionar
              </button>
            </div>
            {/* Discount Product 3 */}
            <div className="bg-white rounded-2xl p-4 border border-gray-100 shadow-sm relative hover:shadow-md transition-shadow cursor-pointer">
              <div className="absolute top-2 left-2 bg-red-500 text-white text-xs font-bold px-2 py-1 rounded-full">
                -20%
              </div>
              <div className="w-full h-24 bg-green-50 rounded-xl mb-3 flex items-center justify-center">
                <Droplets size={48} style={{ color: PrimaryGreen }} />
              </div>
              <h3 className="font-semibold text-sm text-gray-900 mb-1">Creme</h3>
              <div className="flex items-center gap-2 mb-2">
                <span className="font-bold text-sm" style={{ color: PrimaryGreen }}>€ 4,99</span>
                <span className="text-xs text-gray-400 line-through">€ 6,24</span>
              </div>
              <button onClick={() => setCarrinho(carrinho + 1)} className="w-full py-2 rounded-full text-white text-sm font-semibold hover:opacity-90 transition-opacity" style={{ backgroundColor: PrimaryGreen }}>
                Adicionar
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Mais Avaliados Section */}
      <div className={`${isMobile ? 'px-4' : 'px-8'} mb-6`}>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-bold text-gray-900">Mais avaliados</h2>
          <button className="text-sm font-semibold hover:underline" style={{ color: PrimaryGreen }}>Ver todos</button>
        </div>
        <div className={`grid ${isMobile ? 'grid-cols-1' : 'grid-cols-2'} gap-4`}>
          {/* Pharmacy 1 */}
          <div className="bg-white rounded-2xl p-4 border border-gray-100 shadow-sm hover:shadow-md transition-shadow cursor-pointer">
            <div className="flex items-start gap-3">
              <div className="w-12 h-12 rounded-xl bg-green-50 flex items-center justify-center">
                <Building2 size={24} style={{ color: PrimaryGreen }} />
              </div>
              <div className="flex-1">
                <h3 className="font-semibold text-gray-900">Farmácia da Praça</h3>
                <p className="text-xs text-gray-500 mb-2">Aberta até às 22h - 1,2 km</p>
                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-1">
                    <Star size={16} fill={PrimaryGreen} style={{ color: PrimaryGreen }} />
                    <span className="text-sm font-semibold">4.9</span>
                  </div>
                  <span className="text-xs text-gray-400">220 avaliações</span>
                </div>
              </div>
            </div>
          </div>
          {/* Pharmacy 2 */}
          <div className="bg-white rounded-2xl p-4 border border-gray-100 shadow-sm hover:shadow-md transition-shadow cursor-pointer">
            <div className="flex items-start gap-3">
              <div className="w-12 h-12 rounded-xl bg-green-50 flex items-center justify-center">
                <Building2 size={24} style={{ color: PrimaryGreen }} />
              </div>
              <div className="flex-1">
                <h3 className="font-semibold text-gray-900">Farmácia Verde</h3>
                <p className="text-xs text-gray-500 mb-2">Aberta até às 20h - 1,8 km</p>
                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-1">
                    <Star size={16} fill={PrimaryGreen} style={{ color: PrimaryGreen }} />
                    <span className="text-sm font-semibold">4.8</span>
                  </div>
                  <span className="text-xs text-gray-400">214 avaliações</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Desktop Header with Navigation */}
      {isDesktop && (
        <header className="sticky top-0 bg-white border-b border-gray-100 z-50 px-8 py-4">
          <div className="max-w-7xl mx-auto flex items-center justify-between">
            <h1 className="text-2xl font-bold" style={{ color: PrimaryGreen }}>cuida+</h1>
            <nav className="flex items-center gap-8">
              <button className="flex items-center gap-2 text-gray-600 hover:text-gray-900 transition-colors">
                <Grid3X3 size={20} />
                <span className="text-sm font-medium">Catálogo</span>
              </button>
              <button className="flex items-center gap-2 text-gray-600 hover:text-gray-900 transition-colors">
                <Compass size={20} />
                <span className="text-sm font-medium">Explorar</span>
              </button>
              <button className="flex items-center gap-2 font-semibold" style={{ color: PrimaryGreen }}>
                <Home size={20} />
                <span className="text-sm">Início</span>
              </button>
              <button className="flex items-center gap-2 text-gray-600 hover:text-gray-900 transition-colors">
                <Lightbulb size={20} />
                <span className="text-sm font-medium">IA</span>
              </button>
              <button className="flex items-center gap-2 text-gray-600 hover:text-gray-900 transition-colors">
                <User size={20} />
                <span className="text-sm font-medium">Perfil</span>
              </button>
            </nav>
            <button className="p-2 rounded-full bg-green-50 hover:bg-green-100 transition-colors" style={{ color: PrimaryGreen }}>
              <ShoppingCart size={24} />
            </button>
          </div>
        </header>
      )}

      {/* Mobile Bottom Navigation */}
      {isMobile && (
        <nav className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-100 p-2 flex justify-around items-center z-50">
          <button className="flex flex-col items-center gap-1 p-2 text-gray-400 hover:text-gray-600 transition-colors">
            <Grid3X3 size={24} />
            <span className="text-xs">Catálogo</span>
          </button>
          <button className="flex flex-col items-center gap-1 p-2 text-gray-400 hover:text-gray-600 transition-colors">
            <Compass size={24} />
            <span className="text-xs">Explorar</span>
          </button>
          <button className="flex flex-col items-center gap-1 p-2" style={{ color: PrimaryGreen }}>
            <Home size={24} />
            <span className="text-xs font-semibold">Início</span>
          </button>
          <button className="flex flex-col items-center gap-1 p-2 text-gray-400 hover:text-gray-600 transition-colors">
            <Lightbulb size={24} />
            <span className="text-xs">IA</span>
          </button>
          <button className="flex flex-col items-center gap-1 p-2 text-gray-400 hover:text-gray-600 transition-colors">
            <User size={24} />
            <span className="text-xs">Perfil</span>
          </button>
        </nav>
      )}
    </div>
  );
}
