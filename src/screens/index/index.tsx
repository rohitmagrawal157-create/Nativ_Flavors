'use client'

import NavbarOne from '../../components/navbar/navbar-one'
import SliderOne from '../../components/banner-slider/slider-one'
import FooterOne from '../../components/footer/footer-one'
import ScrollToTop from '../../components/scroll-to-top'
import ProductCategorySlider from '../../components/allproduct/productcategoryslider'
import TrendsYouMayLike from '../../components/allproduct/TrendsYouMayLike'
import NewProducts from '../../components/allproduct/NewProducts'
import CustomerReviews from '../../components/home/customer-reviews'
import HomeMotion from '../../components/home/home-motion'

function Index() {
  return (
    <div className="w-full overflow-x-clip">
      <NavbarOne />
      <HomeMotion>
        <SliderOne />
       
      
        <NewProducts />
        {/* <ProductCategorySlider /> */}
        <TrendsYouMayLike />
        <CustomerReviews />
      </HomeMotion>
      <HomeMotion>
        <FooterOne />
      </HomeMotion>
      <ScrollToTop />
    </div>
  )
}

export default Index
