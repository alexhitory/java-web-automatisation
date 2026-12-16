package ru.booker.pages;

import ru.booker.components.TextInput;

import static com.codeborne.selenide.Condition.*;
import static com.codeborne.selenide.Selenide.*;
import static com.codeborne.selenide.WebDriverConditions.urlContaining;

public final class ReservationPage {
    public ReservationPage shouldBeOpened() {
        webdriver().shouldHave(urlContaining("/reservation/"));
        $("#doReservation").shouldBe(visible).shouldHave(exactText("Reserve Now"));
        return this;
    }

    public ReservationPage shouldShowPriceSummary() {
        $(".booking-card").shouldHave(text("Price Summary"), text("Total"), text("per night"));
        return this;
    }

    public ReservationPage startReservation() {
        $("#doReservation").click();
        new TextInput($("input[name='firstname']")).shouldBeVisible();
        new TextInput($("input[name='lastname']")).shouldBeVisible();
        new TextInput($("input[name='email']")).shouldBeVisible();
        new TextInput($("input[name='phone']")).shouldBeVisible();
        return this;
    }

    public ReservationPage submitEmptyForm() {
        $(".booking-card form button.btn-primary").click();
        return this;
    }

    public ReservationPage shouldShowRequiredGuestErrors() {
        $(".booking-card .alert-danger").shouldBe(visible)
                .shouldHave(text("Firstname should not be blank"), text("Lastname should not be blank"),
                        text("must not be empty"));
        $(".booking-card").shouldNotHave(text("Booking Confirmed"));
        new TextInput($("input[name='firstname']")).shouldBeVisible();
        return this;
    }
}
