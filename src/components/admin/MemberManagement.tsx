"use client";

import React, { useEffect, useState } from "react";
import { useYoga } from "@/context/YogaContext";
import { Member, MemberStatus, AttendanceRecord } from "@/types/yoga";
import { Skeleton, useDelayedSkeleton } from "@/components/common/Skeleton";
import {
  Users,
  UserPlus,
  Search,
  Filter,
  Edit,
  History,
  Calendar,
  Phone,
  Mail,
  ShieldCheck,
  CheckCircle,
  XCircle,
  AlertCircle,
  Clock,
  Sparkles,
  X,
  Plus,
  Archive,
  RotateCcw,
  RefreshCw,
} from "lucide-react";

export const MemberManagement: React.FC = () => {
  const {
    members,
    archivedMembers,
    membersLoading,
    memberDataError,
    refreshAdminMembers,
    addMember,
    archiveMember,
    restoreMember,
    updateMember,
    updateMemberStatus,
    attendanceRecords,
  } = useYoga();

  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");

  // Modals state
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingMember, setEditingMember] = useState<Member | null>(null);
  const [viewHistoryMember, setViewHistoryMember] = useState<Member | null>(null);
  const [archivingMember, setArchivingMember] = useState<Member | null>(null);
  const [isArchivingMember, setIsArchivingMember] = useState(false);

  // New Member Form State
  const [newName, setNewName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [newNotes, setNewNotes] = useState("");
  const [newQuota, setNewQuota] = useState(10);
  const [newValidMonths, setNewValidMonths] = useState(1);

  useEffect(() => {
    void refreshAdminMembers();
  }, [refreshAdminMembers]);

  // Filter members
  const memberList = statusFilter === "archived" ? archivedMembers : members;
  const filteredMembers = memberList.filter((m) => {
    const matchesSearch =
      m.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      m.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
      m.phone.includes(searchTerm);
    const matchesStatus =
      statusFilter === "all" || statusFilter === "archived" ? true : m.status === statusFilter;
    return matchesSearch && matchesStatus;
  });
  const isLoadingEmptyMembers = membersLoading && filteredMembers.length === 0;
  const showMemberSkeleton = useDelayedSkeleton(isLoadingEmptyMembers);
  const renderMemberSkeleton = isLoadingEmptyMembers || showMemberSkeleton;

  const handleCreateMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newEmail.trim() || !newPhone.trim()) {
      alert("Mohon lengkapi nama, email, dan nomor telepon.");
      return;
    }

    const today = new Date();
    const joinDateStr = today.toISOString().split("T")[0];

    const expiry = new Date(today);
    expiry.setMonth(expiry.getMonth() + newValidMonths);
    const validUntilStr = expiry.toISOString().split("T")[0];

    const saved = await addMember({
      name: newName.trim(),
      email: newEmail.trim(),
      phone: newPhone.trim(),
      status: "active",
      joinDate: joinDateStr,
      membershipValidUntil: validUntilStr,
      regularQuota: newQuota,
      compensationQuota: 0,
      notes: newNotes.trim() || undefined,
      avatarUrl: "/zky-yoga-member-default.png",
    });
    if (!saved) return;

    // Reset & close
    setNewName("");
    setNewEmail("");
    setNewPhone("");
    setNewNotes("");
    setNewQuota(10);
    setNewValidMonths(1);
    setIsAddModalOpen(false);
  };

  const handleUpdateMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingMember) return;

    const saved = await updateMember(editingMember.id, {
      name: editingMember.name,
      email: editingMember.email,
      phone: editingMember.phone,
      status: editingMember.status,
      membershipValidUntil: editingMember.membershipValidUntil,
      notes: editingMember.notes,
    });

    if (saved) setEditingMember(null);
  };

  const handleArchiveMember = async () => {
    if (!archivingMember || isArchivingMember) return;

    setIsArchivingMember(true);
    const archived = await archiveMember(archivingMember.id);
    setIsArchivingMember(false);
    if (archived) setArchivingMember(null);
  };

  const handleRestoreMember = async (member: Member) => {
    await restoreMember(member.id);
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-2 border-b border-prana-sand pb-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold text-prana-espresso">Manajemen member</h2>
          <p className="mt-2 text-sm text-prana-brown">
            Kelola profil, status membership, kuota, dan riwayat kehadiran.
          </p>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row">
          <button
            type="button"
            onClick={() => void refreshAdminMembers(true)}
            disabled={membersLoading}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-prana-sand bg-white px-4 text-sm font-semibold text-prana-earth transition-colors hover:bg-prana-cream focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-prana-earth disabled:cursor-wait disabled:opacity-60"
          >
            <RefreshCw
              className={`h-4 w-4 ${membersLoading ? "animate-spin" : ""}`}
              aria-hidden="true"
            />
            <span>{membersLoading ? "Memuat…" : "Muat ulang"}</span>
          </button>
          <button
            type="button"
            onClick={() => setIsAddModalOpen(true)}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-prana-earth px-4 text-sm font-semibold text-white transition-colors hover:bg-prana-espresso focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-prana-earth focus-visible:ring-offset-2"
          >
            <UserPlus className="h-4 w-4" aria-hidden="true" />
            <span>Tambah member</span>
          </button>
        </div>
      </header>

      {memberDataError && (
        <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          {memberDataError}
        </div>
      )}

      {/* Filters & Search Bar */}
      <section className="flex flex-col items-stretch justify-between gap-2 rounded-xl border border-prana-sand bg-white p-4 sm:flex-row sm:items-center">
        <div className="relative w-full sm:w-80">
          <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-prana-brown" aria-hidden="true" />
          <input
            type="text"
            placeholder="Cari nama, email, atau nomor HP..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="min-h-12 w-full rounded-lg border border-prana-sand bg-white py-2 pl-10 pr-4 text-base text-prana-espresso focus:outline-none focus:ring-2 focus:ring-prana-earth"
          />
        </div>

        {/* Status Filter Tabs */}
        <div className="no-scrollbar flex w-full items-center gap-2 overflow-x-auto pb-2 sm:w-auto sm:pb-2">
          {[
            { id: "all", label: "Semua" },
            { id: "active", label: "Aktif" },
            { id: "expired", label: "Kedaluwarsa" },
            { id: "inactive", label: "Non-aktif" },
            { id: "archived", label: `Arsip (${archivedMembers.length})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              aria-pressed={statusFilter === tab.id}
              onClick={() => setStatusFilter(tab.id)}
              className={`min-h-11 rounded-lg px-4 text-sm font-medium whitespace-nowrap transition-colors ${
                statusFilter === tab.id
                  ? "bg-prana-earth text-white"
                  : "border border-prana-sand bg-white text-prana-earth hover:bg-prana-cream"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </section>

      {/* Mobile Card View (sm:hidden) */}
      <div className="sm:hidden space-y-2">
        {renderMemberSkeleton ? (
          <div
            role={showMemberSkeleton ? "status" : undefined}
            aria-label={showMemberSkeleton ? "Memuat data member" : undefined}
            aria-hidden={!showMemberSkeleton}
            className={`space-y-2 transition-opacity duration-100 motion-reduce:transition-none ${
              showMemberSkeleton ? "opacity-100" : "opacity-0"
            }`}
          >
            {Array.from({ length: 3 }, (_, index) => (
              <div key={index} className="space-y-2 rounded-xl border border-prana-sand bg-white p-4">
                <div className="flex items-center gap-2">
                  <Skeleton className="h-10 w-10 shrink-0 rounded-full" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-4 w-32" />
                    <Skeleton className="h-4 w-24" />
                  </div>
                  <Skeleton className="h-8 w-16" />
                </div>
                <Skeleton className="h-16 w-full" />
                <Skeleton className="h-8 w-full" />
              </div>
            ))}
          </div>
        ) : filteredMembers.length === 0 ? (
          <div className="rounded-xl border border-prana-sand bg-white p-6 text-center text-sm text-prana-brown">
            Tidak ada member yang sesuai dengan pencarian.
          </div>
        ) : (
          filteredMembers.map((member) => (
            <div
              key={member.id}
              className="space-y-2 rounded-xl border border-prana-sand bg-white p-4"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <img
                    src="/zky-yoga-member-default.png"
                    alt={member.name}
                    className="w-10 h-10 rounded-full object-cover border border-prana-sand shrink-0"
                  />
                  <div>
                    <h4 className="font-bold text-prana-espresso text-sm">{member.name}</h4>
                    <div className="mt-2 text-sm text-prana-brown">{member.phone}</div>
                  </div>
                </div>

                <span
                  className={`inline-flex items-center gap-2 rounded-md p-2 text-xs font-semibold ${
                    member.archivedAt
                      ? "bg-prana-peach text-prana-earth"
                      : member.status === "active"
                      ? "bg-prana-sand text-prana-earth"
                      : member.status === "expired"
                      ? "bg-amber-100 text-prana-earth"
                      : "bg-prana-peach text-prana-earth"
                  }`}
                >
                  {member.archivedAt ? "ARSIP" : member.status.toUpperCase()}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2 rounded-lg bg-prana-cream p-4 text-center text-sm">
                <div>
                  <span className="block text-xs font-medium text-prana-brown">Reguler</span>
                  <span className="font-mono font-bold text-prana-teal">{member.regularQuota} / 10</span>
                </div>
                <div className="border-l border-r border-prana-sand">
                  <span className="block text-xs font-medium text-prana-brown">Komp.</span>
                  <span className="font-mono font-bold text-prana-earth">+{member.compensationQuota}</span>
                </div>
                <div>
                  <span className="block text-xs font-medium text-prana-brown">Hadir</span>
                  <span className="font-mono font-bold text-prana-espresso">{member.totalAttended}x</span>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-2 text-sm text-prana-brown">
                <span>Berlaku: <strong className="text-prana-earth font-mono">{member.membershipValidUntil}</strong></span>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setViewHistoryMember(member)}
                    className="inline-flex min-h-11 items-center gap-2 rounded-lg px-2 text-sm font-medium text-prana-earth hover:bg-prana-cream"
                  >
                    <History className="w-3.5 h-3.5" />
                    <span>Riwayat</span>
                  </button>
                  {member.archivedAt ? (
                    <button
                      onClick={() => void handleRestoreMember(member)}
                      aria-label={`Pulihkan ${member.name}`}
                      className="flex min-h-11 items-center gap-2 rounded-lg bg-prana-offwhite px-2 text-prana-earth hover:bg-prana-cream"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>Pulihkan</span>
                    </button>
                  ) : (
                    <>
                      <button
                        onClick={() => setEditingMember(member)}
                        className="p-2 bg-prana-offwhite hover:bg-prana-peach rounded-lg text-prana-earth font-medium flex items-center gap-2 text-[11px]"
                      >
                        <Edit className="w-3.5 h-3.5" />
                        <span>Ubah</span>
                      </button>
                      <button
                        onClick={() => setArchivingMember(member)}
                        aria-label={`Arsipkan ${member.name}`}
                        className="flex min-h-11 min-w-11 items-center justify-center rounded-lg bg-prana-offwhite text-prana-earth hover:bg-prana-cream"
                      >
                        <Archive className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
              </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Desktop Member Table (hidden sm:block) */}
      <div className="hidden sm:block bg-prana-offwhite rounded-3xl border border-prana-peach shadow-sm overflow-hidden">
        <div
          tabIndex={0}
          role="region"
          aria-labelledby="member-table-caption"
          className="overflow-x-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-prana-earth"
        >
          <table className="w-full text-left text-xs text-prana-brown">
            <caption id="member-table-caption" className="sr-only">
              Daftar member studio yoga beserta status membership dan kuota
            </caption>
            <thead className="bg-prana-cream/80 text-prana-earth font-semibold uppercase tracking-wider border-b border-prana-peach">
              <tr>
                <th scope="col" className="p-4">Member</th>
                <th scope="col" className="p-4">Kontak</th>
                <th scope="col" className="p-4">Status Membership</th>
                <th scope="col" className="p-4">Masa Berlaku</th>
                <th scope="col" className="p-4 text-center">Kuota Reguler (10/bln)</th>
                <th scope="col" className="p-4 text-center">Kompensasi</th>
                <th scope="col" className="p-4 text-center">Total Hadir</th>
                <th scope="col" className="p-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-prana-sand/60">
              {renderMemberSkeleton ? (
                Array.from({ length: 4 }, (_, index) => (
                  <tr
                    key={index}
                    role={index === 0 && showMemberSkeleton ? "status" : undefined}
                    aria-label={index === 0 && showMemberSkeleton ? "Memuat data member" : undefined}
                    aria-hidden={!showMemberSkeleton || index > 0}
                    className={`transition-opacity duration-100 motion-reduce:transition-none ${
                      showMemberSkeleton ? "opacity-100" : "opacity-0"
                    }`}
                  >
                    <td colSpan={8} className="p-4">
                      <div className="grid grid-cols-4 items-center gap-4">
                        <div className="flex items-center gap-2">
                          <Skeleton className="h-9 w-9 shrink-0 rounded-full" />
                          <div className="space-y-2">
                            <Skeleton className="h-4 w-28" />
                            <Skeleton className="h-3 w-20" />
                          </div>
                        </div>
                        <Skeleton className="h-8 w-32" />
                        <Skeleton className="h-8 w-24" />
                        <Skeleton className="h-8 w-20 justify-self-end" />
                      </div>
                    </td>
                  </tr>
                ))
              ) : filteredMembers.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-prana-brown/70">
                    Tidak ada member yang sesuai dengan pencarian.
                  </td>
                </tr>
              ) : (
                filteredMembers.map((member) => (
                  <tr key={member.id} className="hover:bg-prana-cream/60 transition-colors">
                    {/* Member Info */}
                    <td className="p-4">
                      <div className="flex items-center gap-2">
                        <img
                          src="/zky-yoga-member-default.png"
                          alt={member.name}
                          className="w-9 h-9 rounded-full object-cover border border-prana-sand"
                        />
                        <div>
                          <div className="font-semibold text-prana-espresso text-sm">{member.name}</div>
                          <div className="text-[11px] text-prana-brown/70">
                            Bergabung: {member.joinDate}
                          </div>
                        </div>
                      </div>
                    </td>

                    {/* Contact */}
                    <td className="p-4">
                      <div className="space-y-2">
                        <div className="text-prana-earth font-mono">{member.phone}</div>
                        <div className="text-[11px] text-prana-brown/70">{member.email}</div>
                      </div>
                    </td>

                    {/* Status Badges */}
                    <td className="p-4">
                      <span
                        className={`inline-flex items-center gap-2 p-2 rounded-full text-[11px] font-semibold ${
                          member.archivedAt
                            ? "bg-prana-peach text-prana-earth border border-prana-sand"
                            : member.status === "active"
                            ? "bg-prana-sand text-prana-earth border border-prana-sand"
                            : member.status === "expired"
                            ? "bg-amber-100 text-prana-earth border border-amber-200"
                            : "bg-prana-peach text-prana-earth"
                        }`}
                      >
                        {member.archivedAt && <Archive className="w-3 h-3" />}
                        {member.status === "active" && <CheckCircle className="w-3 h-3 text-prana-earth" />}
                        {member.status === "expired" && <AlertCircle className="w-3 h-3 text-amber-600" />}
                        {member.status === "inactive" && <XCircle className="w-3 h-3 text-prana-brown" />}
                        {member.archivedAt ? "ARSIP" : member.status.toUpperCase()}
                      </span>
                    </td>

                    {/* Valid Until */}
                    <td className="p-4">
                      <div className="font-mono text-prana-espresso">{member.membershipValidUntil}</div>
                    </td>

                    {/* Regular Quota (10 per month) */}
                    <td className="p-4 text-center">
                      <span
                        className={`inline-block font-mono font-bold p-2 rounded-lg text-xs ${
                          member.regularQuota > 3
                            ? "bg-prana-cream text-prana-teal border border-prana-sand"
                            : member.regularQuota > 0
                            ? "bg-prana-cream text-prana-earth border border-amber-200"
                            : "bg-rose-50 text-rose-800 border border-rose-200"
                        }`}
                      >
                        {member.regularQuota} / 10
                      </span>
                    </td>

                    {/* Compensation Quota */}
                    <td className="p-4 text-center">
                      <span
                        className={`inline-block font-mono font-semibold p-2 rounded-lg text-xs ${
                          member.compensationQuota > 0
                            ? "bg-amber-100 text-prana-espresso border border-amber-300 font-bold"
                            : "text-prana-brown/70"
                        }`}
                      >
                        +{member.compensationQuota}
                      </span>
                    </td>

                    {/* Total Attended */}
                    <td className="p-4 text-center font-mono font-medium text-prana-earth">
                      {member.totalAttended}x
                    </td>

                    {/* Actions */}
                    <td className="p-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => setViewHistoryMember(member)}
                          className="p-2 hover:bg-prana-offwhite rounded-lg text-prana-brown transition-colors"
                          title="Lihat Riwayat Kehadiran Member"
                        >
                          <History className="w-4 h-4 text-sky-700" />
                        </button>
                        {member.archivedAt ? (
                          <button
                            onClick={() => void handleRestoreMember(member)}
                            className="inline-flex items-center gap-2 rounded-lg p-2 text-prana-earth hover:bg-prana-cream"
                            title="Pulihkan member"
                            aria-label={`Pulihkan ${member.name}`}
                          >
                            <RotateCcw className="h-4 w-4" />
                            Pulihkan
                          </button>
                        ) : (
                          <>
                            <button
                              onClick={() => setEditingMember(member)}
                              className="p-2 hover:bg-prana-offwhite rounded-lg text-prana-brown transition-colors"
                              title="Ubah Data Member"
                              aria-label={`Ubah data ${member.name}`}
                            >
                              <Edit className="w-4 h-4 text-prana-earth" />
                            </button>
                            <button
                              onClick={() => setArchivingMember(member)}
                              className="p-2 hover:bg-prana-cream rounded-lg text-prana-earth transition-colors"
                              title="Arsipkan Member"
                              aria-label={`Arsipkan ${member.name}`}
                            >
                              <Archive className="w-4 h-4" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* MODAL 1: Tambah Member Baru */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-prana-espresso/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="relative bg-prana-offwhite w-full max-w-md rounded-3xl shadow-2xl border border-prana-sand overflow-hidden flex flex-col">
            <div className="bg-prana-espresso text-white p-6 relative">
              <button
                onClick={() => setIsAddModalOpen(false)}
                className="absolute top-5 right-5 p-2 rounded-full bg-prana-offwhite/10 hover:bg-prana-offwhite/20 text-white transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
              <div className="flex items-center gap-2 text-prana-gold text-xs font-semibold uppercase tracking-wider mb-2">
                <UserPlus className="w-4 h-4" />
                <span>Pendaftaran Member Baru</span>
              </div>
              <h3 className="text-xl font-bold font-serif">Tambah Data Member</h3>
            </div>

            <form onSubmit={handleCreateMember} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-prana-earth uppercase tracking-wider mb-2">
                  Nama Lengkap <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Dian Sastrowardoyo"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="w-full text-xs p-2 rounded-xl border border-prana-sand focus:outline-none focus:ring-2 focus:ring-prana-brown"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-semibold text-prana-earth uppercase tracking-wider mb-2">
                    Email <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="email"
                    required
                    placeholder="nama@email.com"
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    className="w-full text-xs p-2 rounded-xl border border-prana-sand focus:outline-none focus:ring-2 focus:ring-prana-brown"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-prana-earth uppercase tracking-wider mb-2">
                    Nomor WhatsApp <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="0812-xxxx-xxxx"
                    value={newPhone}
                    onChange={(e) => setNewPhone(e.target.value)}
                    className="w-full text-xs p-2 rounded-xl border border-prana-sand focus:outline-none focus:ring-2 focus:ring-prana-brown"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-semibold text-prana-earth uppercase tracking-wider mb-2">
                    Kuota Awal Kelas
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={30}
                    value={newQuota}
                    onChange={(e) => setNewQuota(Number(e.target.value))}
                    className="w-full text-xs p-2 rounded-xl border border-prana-sand focus:outline-none focus:ring-2 focus:ring-prana-brown font-mono"
                  />
                  <span className="text-[10px] text-prana-brown/70">Standar 10 kelas / bulan</span>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-prana-earth uppercase tracking-wider mb-2">
                    Masa Berlaku
                  </label>
                  <select
                    value={newValidMonths}
                    onChange={(e) => setNewValidMonths(Number(e.target.value))}
                    className="w-full text-xs p-2 rounded-xl border border-prana-sand focus:outline-none focus:ring-2 focus:ring-prana-brown"
                  >
                    <option value={1}>1 Bulan</option>
                    <option value={3}>3 Bulan</option>
                    <option value={6}>6 Bulan</option>
                    <option value={12}>1 Tahun (12 Bulan)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-prana-earth uppercase tracking-wider mb-2">
                  Catatan Khusus (Opsional)
                </label>
                <textarea
                  rows={2}
                  placeholder="Kondisi kesehatan, preferensi kelas, dll..."
                  value={newNotes}
                  onChange={(e) => setNewNotes(e.target.value)}
                  className="w-full text-xs p-2 rounded-xl border border-prana-sand focus:outline-none focus:ring-2 focus:ring-prana-brown"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="p-4 text-xs font-semibold text-prana-brown hover:bg-prana-offwhite rounded-xl"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="p-4 text-xs font-bold text-white bg-prana-earth hover:bg-prana-earth rounded-xl shadow-md"
                >
                  Simpan Member
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: Ubah Data Member */}
      {editingMember && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-prana-espresso/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="relative bg-prana-offwhite w-full max-w-md rounded-3xl shadow-2xl border border-prana-sand overflow-hidden flex flex-col">
            <div className="bg-prana-espresso text-white p-6 relative">
              <button
                onClick={() => setEditingMember(null)}
                className="absolute top-5 right-5 p-2 rounded-full bg-prana-offwhite/10 hover:bg-prana-offwhite/20 text-white transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
              <div className="flex items-center gap-2 text-prana-gold text-xs font-semibold uppercase tracking-wider mb-2">
                <Edit className="w-4 h-4" />
                <span>Ubah Data & Status Member</span>
              </div>
              <h3 className="text-xl font-bold font-serif">{editingMember.name}</h3>
            </div>

            <form onSubmit={handleUpdateMember} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-prana-earth uppercase tracking-wider mb-2">
                  Nama Member
                </label>
                <input
                  type="text"
                  required
                  value={editingMember.name}
                  onChange={(e) => setEditingMember({ ...editingMember, name: e.target.value })}
                  className="w-full text-xs p-2 rounded-xl border border-prana-sand focus:outline-none focus:ring-2 focus:ring-prana-brown"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-semibold text-prana-earth uppercase tracking-wider mb-2">
                    Email
                  </label>
                  <input
                    type="email"
                    required
                    value={editingMember.email}
                    onChange={(e) => setEditingMember({ ...editingMember, email: e.target.value })}
                    className="w-full text-xs p-2 rounded-xl border border-prana-sand focus:outline-none focus:ring-2 focus:ring-prana-brown"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-prana-earth uppercase tracking-wider mb-2">
                    Nomor WhatsApp
                  </label>
                  <input
                    type="text"
                    required
                    value={editingMember.phone}
                    onChange={(e) => setEditingMember({ ...editingMember, phone: e.target.value })}
                    className="w-full text-xs p-2 rounded-xl border border-prana-sand focus:outline-none focus:ring-2 focus:ring-prana-brown"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-semibold text-prana-earth uppercase tracking-wider mb-2">
                    Status Member
                  </label>
                  <select
                    value={editingMember.status}
                    onChange={(e) =>
                      setEditingMember({ ...editingMember, status: e.target.value as MemberStatus })
                    }
                    className="w-full text-xs p-2 rounded-xl border border-prana-sand focus:outline-none focus:ring-2 focus:ring-prana-brown font-semibold"
                  >
                    <option value="active">Aktif</option>
                    <option value="inactive">Non-aktif / Suspended</option>
                    <option value="expired">Kedaluwarsa</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-prana-earth uppercase tracking-wider mb-2">
                    Masa Berlaku (YYYY-MM-DD)
                  </label>
                  <input
                    type="date"
                    value={editingMember.membershipValidUntil}
                    onChange={(e) =>
                      setEditingMember({ ...editingMember, membershipValidUntil: e.target.value })
                    }
                    className="w-full text-xs p-2 rounded-xl border border-prana-sand focus:outline-none focus:ring-2 focus:ring-prana-brown font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-prana-earth uppercase tracking-wider mb-2">
                  Catatan Khusus
                </label>
                <textarea
                  rows={2}
                  value={editingMember.notes || ""}
                  onChange={(e) => setEditingMember({ ...editingMember, notes: e.target.value })}
                  className="w-full text-xs p-2 rounded-xl border border-prana-sand focus:outline-none focus:ring-2 focus:ring-prana-brown"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingMember(null)}
                  className="p-4 text-xs font-semibold text-prana-brown hover:bg-prana-offwhite rounded-xl"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="p-4 text-xs font-bold text-white bg-prana-earth hover:bg-prana-earth rounded-xl shadow-md"
                >
                  Perbarui Data
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: Riwayat Kehadiran Member */}
      {viewHistoryMember && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-prana-espresso/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="relative bg-prana-offwhite w-full max-w-2xl rounded-3xl shadow-2xl border border-prana-sand overflow-hidden flex flex-col max-h-[85vh]">
            <div className="bg-sky-900 text-white p-6 relative">
              <button
                onClick={() => setViewHistoryMember(null)}
                className="absolute top-5 right-5 p-2 rounded-full bg-prana-offwhite/10 hover:bg-prana-offwhite/20 text-white transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
              <div className="flex items-center gap-2 text-sky-200 text-xs font-semibold uppercase tracking-wider mb-2">
                <History className="w-4 h-4" />
                <span>Riwayat Kehadiran & Pemotongan Kuota</span>
              </div>
              <h3 className="text-xl font-bold font-serif">{viewHistoryMember.name}</h3>
              <p className="text-xs text-sky-200 mt-2">
                Total Kehadiran: {viewHistoryMember.totalAttended} kelas • Sisa Kuota Reguler:{" "}
                {viewHistoryMember.regularQuota} • Kompensasi: +{viewHistoryMember.compensationQuota}
              </p>
            </div>

            <div className="p-6 overflow-y-auto space-y-2">
              {attendanceRecords.filter((a) => a.memberId === viewHistoryMember.id).length === 0 ? (
                <div className="py-12 text-center text-prana-brown/70 text-xs">
                  Belum ada catatan kehadiran untuk member ini.
                </div>
              ) : (
                attendanceRecords
                  .filter((a) => a.memberId === viewHistoryMember.id)
                  .map((record) => (
                    <div
                      key={record.id}
                      className="p-4 rounded-2xl bg-prana-cream border border-prana-sand flex items-center justify-between gap-2 text-xs"
                    >
                      <div>
                        <div className="font-bold text-prana-espresso">{record.className}</div>
                        <div className="text-[11px] text-prana-brown mt-2 flex items-center gap-2">
                          <span>Instruktur: <strong>{record.tutorName}</strong></span>
                          <span>Tanggal: <strong>{record.sessionDate}</strong></span>
                          <span>Sesi: <strong>{record.sessionType.toUpperCase()}</strong></span>
                        </div>
                      </div>

                      <div className="text-right">
                        <span
                          className={`inline-block p-2 rounded-full text-[11px] font-bold ${
                            record.quotaTypeUsed === "reguler"
                              ? "bg-prana-sand/60 text-prana-teal border border-prana-sand"
                              : "bg-amber-100 text-prana-earth border border-amber-200"
                          }`}
                        >
                          Pakai Kuota {record.quotaTypeUsed.toUpperCase()}
                        </span>
                        <div className="text-[10px] text-prana-brown/70 mt-2">
                          Waktu Absen: {new Date(record.checkInTime).toLocaleTimeString("id-ID")}
                        </div>
                      </div>
                    </div>
                  ))
              )}
            </div>

            <div className="p-4 bg-prana-cream border-t border-prana-sand flex justify-end">
              <button
                onClick={() => setViewHistoryMember(null)}
                className="p-4 bg-prana-peach hover:bg-prana-sand text-prana-earth font-semibold rounded-xl text-xs transition-colors"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {archivingMember && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-prana-espresso/80 p-4">
          <section
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="archive-member-title"
            aria-describedby="archive-member-description"
            className="w-full max-w-md rounded-2xl border border-prana-sand bg-prana-offwhite p-6 shadow-2xl sm:p-6"
          >
            <div className="flex items-start gap-2">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-prana-cream text-prana-earth">
                <Archive className="h-5 w-5" />
              </span>
              <div>
                <h3 id="archive-member-title" className="text-lg font-bold text-prana-espresso">
                  Arsipkan member?
                </h3>
                <p id="archive-member-description" className="mt-2 text-sm leading-5 text-prana-brown">
                  Akun login <strong className="text-prana-espresso">{archivingMember.name}</strong> akan
                  dinonaktifkan dan disembunyikan dari daftar aktif. Riwayat absensi serta kompensasi
                  tetap tersimpan dan akun dapat dipulihkan dari tab Arsip.
                </p>
              </div>
            </div>
            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                disabled={isArchivingMember}
                onClick={() => setArchivingMember(null)}
                className="min-h-11 rounded-xl px-4 text-sm font-semibold text-prana-earth hover:bg-prana-cream disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={isArchivingMember}
                onClick={() => void handleArchiveMember()}
                className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-prana-earth px-4 text-sm font-semibold text-white hover:bg-prana-espresso disabled:cursor-not-allowed disabled:opacity-60"
              >
                <Archive className="h-4 w-4" />
                {isArchivingMember ? "Mengarsipkan..." : "Arsipkan member"}
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
};
