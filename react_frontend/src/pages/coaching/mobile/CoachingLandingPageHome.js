import React from "react";
import Header from "../../general_components/mobile/Header";
import CoachingBookDemo from "../../coaching/mobile/CoachingBookDemo";
import ScrollerSolution from "../../general_components/mobile/ScrollerSolution";
import CoachingTrustedBy from "../../coaching/mobile/CoachingTrustedBy";
import CoachingEducators from '../../coaching/mobile/CoachingEducators';
import VedioSection from '../../general_components/mobile/VedioSection';
import FeaturedIn from '../../general_components/mobile/FeaturedIn';
import ExplainedCardShow from '../../general_components/mobile/ExplainedCardShow';
import ScrollerTestimonial from '../../general_components/mobile/ScrollerTestimonial';
import CoachingForm from '../../coaching/mobile/CoachingForm';
import Footer from '../../general_components/mobile/Footer';


function CoachingLandingPageHome() {
    return (
        <div className="home_container" >
            <Header />
            <CoachingBookDemo />
            <CoachingTrustedBy />
            <ScrollerSolution />
            <CoachingEducators />
            <VedioSection />
            <FeaturedIn />
            <ExplainedCardShow />
            <ScrollerTestimonial />
            <CoachingForm />
            <Footer />
        </div>
    )
}

export default CoachingLandingPageHome;