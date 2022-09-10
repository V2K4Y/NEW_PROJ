import React from 'react'
import './GibbonFaqContainer.css'

const GibbonFaqContainer = () => {
    const faqs_content = [
        {
            index: "01",
            question: "How can I receive my payment after the transaction is made by someone on my white label portal? ",
            answer: "As soon as any transaction is done on your portal, you will receive the payment directly into your bank account just after two working days. Also, you will receive email & message of transaction done from our side.",
        },
        {
            index: "02",
            question: "How can I track the payments and transactions on my portal?",
            answer: "There is a separate section of ‘payment’ in the admin panel that provides complete transparency of payment related info. You can also see the name of users who have purchased, name of the package purchased and the time of purchase.",
        },
        {
            index: "03",
            question: "Can I make a White label with your program as I don't have any coaching/academics?",
            answer: "Yes, Gibbon is White Label Portal and through it, you can easily start an online academy with your brand name. We have many such clients who do not have their own coaching classes but are still making revenue by using Gibbon in an expandable way.  So anyone driven to open their own Online Education Academy can do so through Gibbon.",
        },
        {
            index: "04",
            question: "Is the ready-made content provided by Gibbon good for my students?",
            answer: "Gibbon is powered by EduGorilla, one of India’s most prestigious educational portals with the trust of 4 Crores+ students and whose content statistically increases student’s chances of clearing the exam by 14 times. Thus, Gibbon ensures that you are provided with only the best content in the market.",
        },
        {
            index: "05",
            question: "How can I earn online?",
            answer: "You are free to choose your own pricing based on your market value, reach & audience that will help you to earn online.",
        },
        {
            index: "06",
            question: "Will I get a White label application along with the test series portal?",
            answer: "Yes, you will get an Android test series Application in your name along with a portal.",
        },
        {
            index: "07",
            question: "Will I get a White label application along with the test series portal?",
            answer: "Yes, it is definitely possible. In that scenario, we can provide you with Technology + Support only.",
        },
    ]

    return (
        <div>
            <div className="faqs_Container">
                {faqs_content.map((faqs_text) => {
                    return (
                        <>
                            <div className="faq_item" >
                                {faqs_text.index}
                            </div>
                            <div className="faq_item">
                                <div className="question_content">
                                    {faqs_text.question}
                                </div>
                                <div className="answer_content">
                                    {faqs_text.answer}
                                </div>
                                <hr style={{ color: "#000000" }} />
                            </div>
                        </>
                    );
                })}
            </div>
        </div >
    )
}

export default GibbonFaqContainer

