import { Injectable, computed, signal } from '@angular/core';

export type UiLang = 'en' | 'ta';

const TRANSLATIONS: Record<UiLang, Record<string, string>> = {
  en: {
    navHome: 'Home',
    navAbout: 'About',
    navFeatures: 'Features',
    navHowItWorks: 'How It Works',
    navContact: 'Contact',
    signIn: 'Sign In',
    registerCitizen: 'Citizen Register',
    backHome: '← Back to Home',
    heroBadge: 'VIT Chennai — HackNorth Polar Edition • Problem Statement 1.3',
    citizenPortal: 'Citizen Portal',
    submitGrievance: 'Submit Grievance',
    myComplaints: 'My Complaints',
    trackComplaint: 'Track Complaint',
    notifications: 'Notifications',
    myProfile: 'My Profile',
    settings: 'Settings',
  },
  ta: {
    navHome: 'முகப்பு',
    navAbout: 'எங்களை பற்றி',
    navFeatures: 'சிறப்பம்சங்கள்',
    navHowItWorks: 'செயல்முறை',
    navContact: 'தொடர்பு',
    signIn: 'உள்நுழைக',
    registerCitizen: 'குடிமக்கள் பதிவு',
    backHome: '← முகப்புக்கு திரும்பு',
    heroBadge: 'VIT சென்னை — HackNorth Polar Edition • சிக்கல் அறிக்கை 1.3',
    citizenPortal: 'குடிமக்கள் தளம்',
    submitGrievance: 'புகார் பதிவு',
    myComplaints: 'என் புகார்கள்',
    trackComplaint: 'புகார் நிலை',
    notifications: 'அறிவிப்புகள்',
    myProfile: 'என் சுயவிவரம்',
    settings: 'அமைப்புகள்',
  },
};

@Injectable({ providedIn: 'root' })
export class LanguageService {
  private readonly langSignal = signal<UiLang>('en');
  readonly lang = this.langSignal.asReadonly();
  readonly dict = computed(() => TRANSLATIONS[this.langSignal()]);

  toggle(): void {
    this.langSignal.update((current) => (current === 'en' ? 'ta' : 'en'));
  }

  setLang(lang: UiLang): void {
    this.langSignal.set(lang);
  }
}
