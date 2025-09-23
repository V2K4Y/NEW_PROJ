import { Carousel } from 'react-bootstrap';
import styles from './OfferBanner.module.css';
import { BASE_URL, banner_styles } from '../../Constant';
import CartPage from '../cart_page/cart_page';
import { useTranslation } from 'react-i18next';
import useOfferBannerData from '../../hooks/useOfferBannerData';

const OfferBanner = ({ paymentSuccessCallback, l2_id }) => {

    const {t} = useTranslation();
    const { offer_banner_data, iframe_url_cart_page, setIframeUrlCartPage, generateOfferUrlAndOpenModal, openBrandingOfferUrl } = useOfferBannerData({ l2_id });

    return (
        offer_banner_data.length > 0
            ? <div className="row">
                <div className="col-12" style={{  minHeight: '181px'}}>
                    <Carousel indicators={true} interval={3000} controls={false}>
                        {offer_banner_data.map((data, idx_banner) => {
                            return (
                                <Carousel.Item className={styles.offer_banner_img_container} key={`offer_img${idx_banner}`}>
                                    <div className={styles.img_container} style={{...banner_styles, display: data[1] === 1 ? 'flex' : 'none', width: '100%'}} onClick={() => { openBrandingOfferUrl(`${JSON.parse(data[0]).target_url}`) }}>
                                        <img className={styles.bleed_blur_img} src={`${BASE_URL}${JSON.parse(data[0]).image_urls[1]}`} loading='eager' fetchpriority="high" alt="offer img" />
                                        <img className={styles.main_image_img} src={`${BASE_URL}${JSON.parse(data[0]).image_urls[1]}`} loading='eager' fetchpriority="high" alt="offer img" />
                                    </div>
                                    <div className={styles.img_container} style={{...banner_styles, display: data[1] === 2 ? 'flex' : 'none', width: '100%'}} onClick={() => { generateOfferUrlAndOpenModal(data[2], data[3], data[4], JSON.parse(data[0]).coupon_code) }}>
                                        <img className={styles.main_image_img} src={`${BASE_URL}${JSON.parse(data[0]).image_urls[1]}`} loading='eager' fetchpriority="high" alt="offer img" />
                                        <img className={styles.bleed_blur_img} src={`${BASE_URL}${JSON.parse(data[0]).image_urls[1]}`} loading='eager' fetchpriority="high" alt="offer img" />
                                    </div>
                                </Carousel.Item>
                            );
                        })}
                    </Carousel>
                    {iframe_url_cart_page ? <CartPage translate={t} iframe_url_cart_page={iframe_url_cart_page} paymentSuccessCallback={paymentSuccessCallback} resetCartPageModalState={() => setIframeUrlCartPage(null)}/> : null}
                </div>
            </div>
            : null
        
    )
}

export default OfferBanner