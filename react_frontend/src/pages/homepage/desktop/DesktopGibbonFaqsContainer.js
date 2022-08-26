import React from 'react'
import './DesktopGibbonFaqsContainer.css'

const DesktopGibbonFaqsContainer = () => {
    let desktop_gibbon_faqs_container_items = [
        {
            index: "01",
            question: "How can I receive my payment after the transaction is made by someone on my white label portal? ",
            answer: "As soon as any transaction is done on your portal, you will receive the payment directly into your bank account just after two working days. Also, you will receive email & message of transaction done from our side.",
            faqs: "FAQs"
        },
        {
            index: "02",
            question: "How can I track the payments and transactions on my portal?",
            answer: "There is a separate section of ‘payment’ in the admin panel that provides complete transparency of payment related info. You can also see the name of users who have purchased, name of the package purchased and the time of purchase.",
            faqs: " "
        },
        {
            index: "03",
            question: "Can I make a White label with your program as I don't have any coaching/academics?",
            answer: "Yes, Gibbon is White Label Portal and through it, you can easily start an online academy with your brand name. We have many such clients who do not have their own coaching classes but are still making revenue by using Gibbon in an expandable way.  So anyone driven to open their own Online Education Academy can do so through Gibbon.",
            faqs: " "
        },
        {
            index: "04",
            question: "Is the ready-made content provided by Gibbon good for my students?",
            answer: "Gibbon is powered by EduGorilla, one of India’s most prestigious educational portals with the trust of 4 Crores+ students and whose content statistically increases student’s chances of clearing the exam by 14 times. Thus, Gibbon ensures that you are provided with only the best content in the market.",
            faqs: " "
        },
        {
            index: "05",
            question: "How can I earn online?",
            answer: "You are free to choose your own pricing based on your market value, reach & audience that will help you to earn online.",
            faqs: " "
        },
        {
            index: "06",
            question: "Will I get a White label application along with the test series portal?",
            answer: "Yes, you will get an Android test series Application in your name along with a portal.",
            faqs: " "
        },
        {
            index: "07",
            question: "Will I get a White label application along with the test series portal?",
            answer: "Yes, it is definitely possible. In that scenario, we can provide you with Technology + Support only.",
            faqs: " "
        },

    ]
    
    return (
        <div className="desktop_main_container" style={{ marginTop: "3em" }}>
            {desktop_gibbon_faqs_container_items.map((faqs_items) => {
                return (
                    <div className="row">
                        <div className="faqs col-2">{faqs_items.faqs}</div>
                        <div className="col-10">
                            <div className="row">
                                <div className=" faqs_index col-1">{faqs_items.index}</div>
                                <div className="col-11">
                                    <p className="faqs_question">{faqs_items.question}</p>
                                    <p className="faqs_answer">{faqs_items.answer}</p>
                                </div>
                            </div>
                            <hr />
                        </div>
                    </div>
                );
            })}
        </div>
    )
}

export default DesktopGibbonFaqsContainer
