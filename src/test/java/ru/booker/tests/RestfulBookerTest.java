package ru.booker.tests;

import io.qameta.allure.Epic;
import io.qameta.allure.Feature;
import io.qameta.allure.Story;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import ru.booker.data.ContactMessageFactory;
import ru.booker.pages.HomePage;

import static io.qameta.allure.Allure.step;

@Epic("Restful Booker")
@DisplayName("Restful Booker: бронирование отеля и обратная связь")
class RestfulBookerTest extends BaseTest {
    @Test
    @Feature("Номера")
    @Story("Каталог номеров")
    @DisplayName("На главной странице отображаются карточки номеров с ценой и кнопкой бронирования")
    void shouldDisplayAvailableRooms() {
        step("Проверить карточки номеров на главной странице",
                () -> new HomePage().open().shouldShowRooms());
    }

    @Test
    @Feature("Бронирование")
    @Story("Переход к бронированию")
    @DisplayName("Из карточки номера можно открыть стоимость проживания и форму данных гостя")
    void shouldOpenReservationFromRoomCard() {
        step("Открыть номер и проверить стоимость и поля гостя", () -> new HomePage().open().firstRoom().book()
                .shouldShowPriceSummary()
                .startReservation());
    }

    @Test
    @Feature("Бронирование")
    @Story("Валидация данных гостя")
    @DisplayName("Бронирование без контактных данных гостя отклоняется")
    void shouldRejectBookingWithoutGuestDetails() {
        step("Отправить пустые данные гостя и проверить ошибки", () -> new HomePage().open().firstRoom().book()
                .startReservation()
                .submitEmptyForm()
                .shouldShowRequiredGuestErrors());
    }

    @Test
    @Feature("Обратная связь")
    @Story("Успешная отправка обращения")
    @DisplayName("Корректное обращение в отель успешно отправляется")
    void shouldSendContactMessage() {
        var message = ContactMessageFactory.validMessage();
        step("Отправить корректное обращение и проверить подтверждение", () -> new HomePage().open().contactForm()
                .fill(message).submit().shouldConfirm(message));
    }

    @Test
    @Feature("Обратная связь")
    @Story("Обязательные поля")
    @DisplayName("Пустая форма обратной связи показывает ошибки обязательных полей")
    void shouldRejectEmptyContactForm() {
        step("Отправить пустую форму и проверить ошибки всех обязательных полей", () -> new HomePage().open().contactForm().submit()
                .shouldShowErrors("Name may not be blank", "Email may not be blank",
                        "Phone may not be blank", "Subject may not be blank", "Message may not be blank"));
    }

    @Test
    @Feature("Обратная связь")
    @Story("Валидация email")
    @DisplayName("Обращение с некорректным email отклоняется")
    void shouldRejectInvalidContactEmail() {
        step("Проверить отклонение обращения с некорректным email", () -> new HomePage().open().contactForm()
                .fill(ContactMessageFactory.withInvalidEmail()).submit()
                .shouldShowErrors("must be a well-formed email address"));
    }
}
