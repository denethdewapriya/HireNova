package com.company.HireNova.Security;

import com.company.HireNova.Entity.Employer.PremiumPackage;
import com.company.HireNova.Repository.Employer.PremiumPackageRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.boot.CommandLineRunner;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Set;


@Component
@RequiredArgsConstructor
public class PremiumPackageInitializer implements CommandLineRunner {

    private final PremiumPackageRepository premiumPackageRepository;

    private record Plan(String name, int days, double price) { }

    private static final List<Plan> PLANS = List.of(
            new Plan("Premium - 1 Day", 1, 2500.00),
            new Plan("Premium - 3 Days", 3, 6000.00),
            new Plan("Premium - 7 Days", 7, 15000.00)
    );

    @Override
    public void run(String... args) {

        for (Plan plan : PLANS) {
            PremiumPackage p = premiumPackageRepository.findByPackageNameIgnoreCase(plan.name())
                    .orElseGet(PremiumPackage::new);
            p.setPackageName(plan.name());
            p.setDurationDays(plan.days());
            p.setPrice(plan.price());
            p.setActive(true);
            premiumPackageRepository.save(p);
        }

        Set<String> names = Set.of(PLANS.get(0).name().toLowerCase(),
                PLANS.get(1).name().toLowerCase(), PLANS.get(2).name().toLowerCase());

        for (PremiumPackage p : premiumPackageRepository.findAll()) {
            if (!names.contains(p.getPackageName().toLowerCase()) && p.isActive()) {
                p.setActive(false);
                premiumPackageRepository.save(p);
                System.out.println("[HireNova] Premium package '" + p.getPackageName() + "' set to inactive.");
            }
        }
    }
}