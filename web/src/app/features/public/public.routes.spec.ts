import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AboutComponent } from './about/about.component';
import { ContactComponent } from './contact/contact.component';
import { FeaturesComponent } from './features/features.component';
import { HowItWorksComponent } from './how-it-works/how-it-works.component';
import { LandingComponent } from './landing/landing.component';

describe('Public Pages', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        LandingComponent,
        AboutComponent,
        FeaturesComponent,
        HowItWorksComponent,
        ContactComponent,
      ],
      providers: [provideRouter([])],
    }).compileComponents();
  });

  it('renders Landing, About, Features, and How It Works pages', () => {
    const landing = TestBed.createComponent(LandingComponent);
    landing.detectChanges();
    expect((landing.nativeElement as HTMLElement).textContent).toContain('JANASETU AI');

    const about = TestBed.createComponent(AboutComponent);
    about.detectChanges();
    expect((about.nativeElement as HTMLElement).textContent).toContain('Responsible AI');

    const features = TestBed.createComponent(FeaturesComponent);
    features.detectChanges();
    expect((features.nativeElement as HTMLElement).textContent).toContain('Department Classification');

    const how = TestBed.createComponent(HowItWorksComponent);
    how.detectChanges();
    expect((how.nativeElement as HTMLElement).textContent).toContain('Citizen Submits Grievance');
  });

  it('validates ContactComponent form and shows local confirmation on valid submit', () => {
    const fixture = TestBed.createComponent(ContactComponent);
    const comp = fixture.componentInstance;
    fixture.detectChanges();

    comp.onSubmit();
    expect(comp.form.invalid).toBeTrue();
    expect(comp.submitted()).toBeFalse();

    comp.form.setValue({
      name: 'Citizen Tester',
      email: 'tester@example.com',
      message: 'Testing the JANASETU AI contact inquiry form.',
    });
    comp.onSubmit();
    expect(comp.submitted()).toBeTrue();
  });
});
